import "server-only";
import { auth } from "@/auth";
import { anthropic, GENERATION_MODEL } from "@/lib/ai/anthropic";

const EXTRACT_TOOL = {
  name: "extract_profile",
  description: "Extract structured professional context from a resume or career summary",
  input_schema: {
    type: "object" as const,
    properties: {
      context: {
        type: "string",
        description:
          "A rich 3-6 sentence professional context paragraph ready to inject into an AI prompt. " +
          "Include: current role, company/industry, years of experience, top 3-5 skills, " +
          "1-2 notable career achievements with specifics. Write in third person ('The author is...'). " +
          "Be specific — avoid generic phrases.",
      },
      headline: {
        type: "string",
        description: "Short professional headline, e.g. 'Senior Frontend Engineer at Stripe'",
      },
    },
    required: ["context", "headline"],
  },
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const text: string = body?.text ?? "";
  if (!text.trim()) return new Response("No resume text provided", { status: 400 });
  if (text.length > 20_000) return new Response("Resume too long (max 20k chars)", { status: 400 });

  const response = await anthropic.messages.create({
    model: GENERATION_MODEL,
    max_tokens: 600,
    system:
      "You extract concise, prompt-ready professional context from resumes. " +
      "Be specific and factual — use real numbers and titles from the resume. Never invent details.",
    messages: [
      {
        role: "user",
        content: `Extract professional context from this resume:\n\n${text}`,
      },
    ],
    tools: [EXTRACT_TOOL],
    tool_choice: { type: "tool", name: "extract_profile" },
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    return new Response("Extraction failed", { status: 500 });
  }

  const result = toolUse.input as { context: string; headline: string };
  return Response.json(result);
}
