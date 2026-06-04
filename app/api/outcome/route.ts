import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { fetchEngagement } from "@/lib/linkedin/client";

const schema = z.object({
  postId: z.string().min(1),
  outcome: z.enum(["FLOP", "OK", "GOOD", "TOOK_OFF"]),
  impressions: z.number().int().nonnegative().optional(),
  reactions: z.number().int().nonnegative().optional(),
  comments: z.number().int().nonnegative().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const { postId, outcome, impressions, reactions, comments } = parsed.data;

  const post = await db.post.findFirst({
    where: { id: postId, user: { email: session.user.email } },
  });
  if (!post) return new Response("Post not found", { status: 404 });

  // Attempt auto-fetch engagement if we have a LinkedIn URN
  let autoMetrics: { reactions?: number; comments?: number } | null = null;
  if (post.linkedinUrn) {
    autoMetrics = await fetchEngagement(post.linkedinUrn).catch(() => null);
  }

  const metrics = {
    impressions,
    reactions: autoMetrics?.reactions ?? reactions,
    comments: autoMetrics?.comments ?? comments,
    fetchedAt: new Date().toISOString(),
    source: autoMetrics ? "auto" : "self-report",
  };

  const updated = await db.post.update({
    where: { id: postId },
    data: { outcome, metrics },
  });

  return Response.json(updated);
}
