import "server-only";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { getAccessToken, fetchEngagement } from "@/lib/linkedin/client";
import { computeAutoOutcome } from "@/lib/loop/autoOutcome";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Per-user on-demand metric sync — called from the Library "Sync metrics" button.
// Syncs all POSTED posts for the current user that have a LinkedIn URN.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) return new Response("User not found", { status: 404 });

  let accessToken: string;
  try {
    accessToken = await getAccessToken(user.id);
  } catch {
    return new Response("LinkedIn token expired — please sign out and sign back in", { status: 400 });
  }

  const posts = await db.post.findMany({
    where: {
      userId: user.id,
      status: "POSTED",
      linkedinUrn: { not: null },
    },
    select: { id: true, linkedinUrn: true, outcome: true, reactions: true, commentsCount: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  let synced = 0;
  let failed = 0;

  // Fetch history once for percentile ranking
  const history = await db.post.findMany({
    where: { userId: user.id, status: "POSTED", reactions: { not: null } },
    select: { reactions: true, commentsCount: true },
  });

  for (const post of posts) {
    const engagement = await fetchEngagement(post.linkedinUrn!, accessToken);
    if (!engagement) { failed++; continue; }

    const autoOutcome = computeAutoOutcome(
      { reactions: engagement.reactions, comments: engagement.comments },
      history
        .filter((h) => h.reactions != null)
        .map((h) => ({ reactions: h.reactions!, comments: h.commentsCount ?? 0 })),
    );

    await db.post.update({
      where: { id: post.id },
      data: {
        reactions: engagement.reactions,
        commentsCount: engagement.comments,
        engagementSyncedAt: new Date(),
        ...(post.outcome == null ? { outcome: autoOutcome } : {}),
      },
    });
    synced++;
  }

  return Response.json({ synced, failed, total: posts.length });
}
