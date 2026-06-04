import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { groq, GENERATION_MODEL } from "@/lib/ai/groq";
import { buildPrompt } from "@/lib/ai/promptBuilder";

// TODO — switch back to Anthropic once subscription is active (see lib/ai/groq.ts for steps)

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  selections: z.object({
    audience: z.string().min(1),
    angle: z.string().min(1),
    tone: z.string().min(1),
    goal: z.string().min(1),
    length: z.string().min(1),
  }),
  topic: z.string().default(""),
  specifics: z.string().default(""),
});

// Simple in-memory rate limit — replaced with Postgres in a future update
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_DAY = 20;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);
  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + 86_400_000 });
    return true;
  }
  if (entry.count >= MAX_PER_DAY) return false;
  entry.count++;
  return true;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return new Response("Invalid input", { status: 400 });
  }

  if (!checkRateLimit(session.user.email)) {
    return new Response("Rate limit reached — max 20 generations per day", { status: 429 });
  }

  const { selections, topic, specifics } = parsed.data;
  const prompt = buildPrompt({ selections, topic, specifics, insights: null });

  try {
    const stream = await groq.chat.completions.create({
      model: GENERATION_MODEL,
      max_tokens: 1024,
      stream: true,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.userMessage },
      ],
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content ?? "";
            if (text) controller.enqueue(encoder.encode(text));
          }
        } catch (e: unknown) {
          if ((e as Error)?.name !== "AbortError") controller.error(e);
        } finally {
          controller.close();
        }
      },
      cancel() {
        stream.controller.abort();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "X-Prompt-User": encodeURIComponent(prompt.userMessage.slice(0, 500)),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    return new Response(msg, { status: 500 });
  }
}
