import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAccessToken, fetchEngagement } from "@/lib/linkedin/client";
import { computeAutoOutcome } from "@/lib/loop/autoOutcome";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESYNC_HOURS = 20;           // re-sync posts that haven't been checked in 20h
const MAX_AGE_DAYS = 14;           // stop syncing posts older than 14 days

export async function GET(request: Request) {
  // Vercel injects Authorization: Bearer {CRON_SECRET} automatically.
  // In dev mode we skip auth so you can hit the endpoint manually.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("Authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const now = Date.now();
  const cutoffDate   = new Date(now - MAX_AGE_DAYS * 86_400_000);
  const resyncBefore = new Date(now - RESYNC_HOURS * 3_600_000);

  // Pick up all POSTED posts from the last 14 days that haven't been synced yet
  // or haven't been re-synced in the last 20 hours.
  const posts = await db.post.findMany({
    where: {
      status: "POSTED",
      linkedinUrn: { not: null },
      createdAt: { gte: cutoffDate },
      OR: [
        { engagementSyncedAt: null },
        { engagementSyncedAt: { lte: resyncBefore } },
      ],
    },
    select: {
      id: true,
      userId: true,
      linkedinUrn: true,
      outcome: true,
    },
    take: 50,
  });

  let synced = 0;
  let skipped = 0;

  for (const post of posts) {
    try {
      const accessToken = await getAccessToken(post.userId);
      const engagement = await fetchEngagement(post.linkedinUrn!, accessToken);

      if (!engagement) {
        // API returned 403 or error — mark synced to stop retrying
        await db.post.update({
          where: { id: post.id },
          data: { engagementSyncedAt: new Date() },
        });
        skipped++;
        continue;
      }

      // Get this user's historical engagement for percentile ranking
      const history = await db.post.findMany({
        where: {
          userId: post.userId,
          status: "POSTED",
          reactions: { not: null },
          id: { not: post.id },
        },
        select: { reactions: true, commentsCount: true },
      });

      const autoOutcome = computeAutoOutcome(
        { reactions: engagement.reactions, comments: engagement.comments },
        history.map((h) => ({ reactions: h.reactions ?? 0, comments: h.commentsCount ?? 0 })),
      );

      await db.post.update({
        where: { id: post.id },
        data: {
          reactions: engagement.reactions,
          commentsCount: engagement.comments,
          engagementSyncedAt: new Date(),
          // Only auto-assign outcome if user hasn't manually rated it
          ...(post.outcome == null ? { outcome: autoOutcome } : {}),
        },
      });
      synced++;
    } catch {
      skipped++;
    }
  }

  return NextResponse.json({ synced, skipped, total: posts.length });
}
