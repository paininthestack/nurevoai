import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { anthropic, GENERATION_MODEL } from "@/lib/ai/anthropic";
import { buildPrompt } from "@/lib/ai/promptBuilder";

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

// Simple in-memory rate limit — replaced with Postgres in Phase 5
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

  const userId = session.user.email;
  if (!checkRateLimit(userId)) {
    return new Response("Rate limit reached — max 20 generations per day", { status: 429 });
  }

  const { selections, topic, specifics } = parsed.data;
  const prompt = buildPrompt({ selections, topic, specifics, insights: null });

  // Forward abort signal to Anthropic stream
  const abortController = new AbortController();
  request.signal.addEventListener("abort", () => abortController.abort());

  try {
    const stream = await anthropic.messages.stream(
      {
        model: GENERATION_MODEL,
        max_tokens: 1024,
        system: prompt.system,
        messages: [{ role: "user", content: prompt.userMessage }],
      },
      { signal: abortController.signal }
    );

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            if (
              chunk.type === "content_block_delta" &&
              chunk.delta.type === "text_delta"
            ) {
              controller.enqueue(encoder.encode(chunk.delta.text));
            }
          }
        } catch (e: unknown) {
          if ((e as Error)?.name !== "AbortError") controller.error(e);
        } finally {
          controller.close();
        }
      },
      cancel() {
        abortController.abort();
      },
    });

    // Also expose the built prompt so the client can show "see what I built"
    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "X-Prompt-System": encodeURIComponent(prompt.system.slice(0, 300)),
        "X-Prompt-User": encodeURIComponent(prompt.userMessage.slice(0, 500)),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    return new Response(msg, { status: 500 });
  }
}
