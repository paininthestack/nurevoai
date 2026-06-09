import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { getAccessToken, fetchEngagement } from "@/lib/linkedin/client";

const schema = z.object({
  postId: z.string().min(1),
  outcome: z.enum(["FLOP", "OK", "GOOD", "TOOK_OFF"]),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const { postId, outcome } = parsed.data;

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) return new Response("User not found", { status: 404 });

  const post = await db.post.findFirst({
    where: { id: postId, userId: user.id },
  });
  if (!post) return new Response("Post not found", { status: 404 });

  // Try auto-fetching engagement so metrics are immediately attached
  let engagement: { reactions: number; comments: number } | null = null;
  if (post.linkedinUrn) {
    try {
      const token = await getAccessToken(user.id);
      engagement = await fetchEngagement(post.linkedinUrn, token);
    } catch {
      // Non-fatal — just record the manual outcome
    }
  }

  const updated = await db.post.update({
    where: { id: postId },
    data: {
      outcome,
      ...(engagement
        ? {
            reactions: engagement.reactions,
            commentsCount: engagement.comments,
            engagementSyncedAt: new Date(),
          }
        : {}),
    },
  });

  return Response.json(updated);
}
