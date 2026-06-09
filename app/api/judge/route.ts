import "server-only";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { anthropic, GENERATION_MODEL } from "@/lib/ai/anthropic";

export const runtime = "nodejs";

export interface JudgementResult {
  overall: number;
  hook: { score: number; note: string };
  clarity: { score: number; note: string };
  authenticity: { score: number; note: string };
  cta: { score: number; note: string };
  topFix: string;
  fixes: string[];
}

const JUDGE_TOOL = {
  name: "judge_post",
  description: "Analyse a LinkedIn post and return a structured quality report",
  input_schema: {
    type: "object" as const,
    properties: {
      overall: { type: "number", description: "Overall post quality score 0-100" },
      hook: {
        type: "object",
        properties: {
          score: { type: "number", description: "0-100" },
          note: { type: "string", description: "One specific sentence on the hook quality" },
        },
        required: ["score", "note"],
      },
      clarity: {
        type: "object",
        properties: {
          score: { type: "number" },
          note: { type: "string", description: "One sentence on clarity and conciseness" },
        },
        required: ["score", "note"],
      },
      authenticity: {
        type: "object",
        properties: {
          score: { type: "number" },
          note: { type: "string", description: "Does it sound human? Any AI-sounding patterns?" },
        },
        required: ["score", "note"],
      },
      cta: {
        type: "object",
        properties: {
          score: { type: "number" },
          note: { type: "string", description: "Is there a clear reason to engage or respond?" },
        },
        required: ["score", "note"],
      },
      topFix: {
        type: "string",
        description: "The single most impactful change to make — specific and actionable",
      },
      fixes: {
        type: "array",
        items: { type: "string" },
        description: "Exactly 2 additional specific improvements",
      },
    },
    required: ["overall", "hook", "clarity", "authenticity", "cta", "topFix", "fixes"],
  },
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const text: string = body?.text ?? "";
  if (!text.trim()) return new Response("No post text provided", { status: 400 });

  const user = await db.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, profile: { select: { context: true, judgeGoal: true, headline: true } } },
  });

  const profile = user?.profile;
  const contextLines: string[] = [];

  if (profile?.context) {
    contextLines.push(`Author context:\n${profile.context}`);
  }
  if (profile?.judgeGoal) {
    contextLines.push(`Their primary content goal: ${profile.judgeGoal}`);
  }

  const userMessage = [
    "Analyse this LinkedIn post:",
    "",
    text,
    "",
    ...(contextLines.length > 0 ? ["---", ...contextLines, "---", ""] : []),
    "Score each dimension 0-100. Be direct — identify exactly what would make this post better.",
  ].join("\n");

  const response = await anthropic.messages.create({
    model: GENERATION_MODEL,
    max_tokens: 700,
    system:
      "You are a brutally honest LinkedIn content analyst. You evaluate posts on hook strength, " +
      "clarity, authenticity (sounds human, not AI), and call-to-action. " +
      "Your feedback is specific and actionable — never vague praise.",
    messages: [{ role: "user", content: userMessage }],
    tools: [JUDGE_TOOL],
    tool_choice: { type: "tool", name: "judge_post" },
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    return new Response("Analysis failed", { status: 500 });
  }

  return Response.json(toolUse.input as JudgementResult);
}
