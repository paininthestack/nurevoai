import { auth } from "@/auth";
import { db } from "@/lib/db";
import { insights } from "@/lib/loop/insights";
import type { PostInput, OutcomeLabel } from "@/lib/loop/types";
import type { Post } from "@prisma/client";
import { InsightsClient } from "./InsightsClient";
import type { MetricsSummary } from "./types";

export type { MetricsSummary };

async function getUserPosts(email: string): Promise<Post[]> {
  try {
    const user = await db.user.findUnique({ where: { email } });
    if (!user) return [];
    return db.post.findMany({
      where: { userId: user.id, status: "POSTED" },
      orderBy: { createdAt: "asc" },
    });
  } catch {
    return [];
  }
}

function buildMetrics(posts: Post[]): MetricsSummary {
  const LABELS: OutcomeLabel[] = ["FLOP", "OK", "GOOD", "TOOK_OFF"];
  const dist = Object.fromEntries(LABELS.map((l) => [l, 0])) as Record<OutcomeLabel, number>;

  let totalReactions = 0;
  let totalComments = 0;
  let engagedCount = 0;
  let autoSyncedCount = 0;

  for (const p of posts) {
    if (p.outcome) dist[p.outcome as OutcomeLabel]++;
    if (p.reactions != null) {
      totalReactions += p.reactions;
      engagedCount++;
    }
    if (p.commentsCount != null) totalComments += p.commentsCount;
    if (p.engagementSyncedAt) autoSyncedCount++;
  }

  return {
    totalPosted: posts.length,
    totalReactions,
    totalComments,
    avgReactions: engagedCount > 0 ? Math.round(totalReactions / engagedCount) : 0,
    avgComments: engagedCount > 0 ? Math.round(totalComments / engagedCount) : 0,
    outcomeDistribution: dist,
    autoSyncedCount,
  };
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

export default async function InsightsPage() {
  const session = await auth();
  const posts = session?.user?.email ? await getUserPosts(session.user.email) : [];
  const postInputs = posts.map(toPostInput);
  const result = insights(postInputs);
  const metrics = buildMetrics(posts);

  return <InsightsClient insights={result} postCount={posts.length} metrics={metrics} />;
}
