import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { anthropic, GENERATION_MODEL } from "@/lib/ai/anthropic";
import { buildPrompt } from "@/lib/ai/promptBuilder";
import { insights } from "@/lib/loop/insights";
import type { PostInput } from "@/lib/loop/types";
import type { Post } from "@prisma/client";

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

function toPostInput(p: Post): PostInput {
  const sel = p.selections as Record<string, string>;
  return {
    id: p.id,
    selections: {
      audience: sel.audience ?? "",
      angle: sel.angle ?? "",
      tone: sel.tone ?? "",
      goal: sel.goal ?? "",
      length: sel.length ?? "",
    },
    topic: p.topic,
    draft: p.draft,
    shipped: p.shipped,
    editDelta: p.editDelta,
    outcome: p.outcome as PostInput["outcome"],
    createdAt: p.createdAt,
  };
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

  const user = await db.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      profile: { select: { context: true } },
    },
  });
  if (!user) return new Response("Unauthorized", { status: 401 });

  if (!checkRateLimit(user.id)) {
    return new Response("Rate limit reached — max 20 generations per day", { status: 429 });
  }

  // Fetch rated posts for learning loop
  const ratedPosts = await db.post.findMany({
    where: { userId: user.id, status: "POSTED", outcome: { not: null } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  const insightsResult = ratedPosts.length >= 3 ? insights(ratedPosts.map(toPostInput)) : null;

  const { selections, topic, specifics } = parsed.data;
  const prompt = buildPrompt({
    selections,
    topic,
    specifics,
    insights: insightsResult,
    profileContext: user.profile?.context ?? null,
  });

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

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "X-Prompt-User": encodeURIComponent(prompt.userMessage.slice(0, 500)),
        "X-Has-Profile": user.profile?.context ? "1" : "0",
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Generation failed";
    return new Response(msg, { status: 500 });
  }
}
