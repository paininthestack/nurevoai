import { auth } from "@/auth";
import { db } from "@/lib/db";
import Link from "next/link";
import type { Post } from "@prisma/client";
import { SyncMetricsButton } from "@/components/library/SyncMetricsButton";
import { RatePost } from "@/components/library/RatePost";

async function getPosts(email: string): Promise<Post[]> {
  try {
    const user = await db.user.findUnique({ where: { email } });
    if (!user) return [];
    return db.post.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  } catch {
    return [];
  }
}

const OUTCOME_COLORS: Record<string, string> = {
  TOOK_OFF: "text-mint bg-mint/10",
  GOOD:     "text-violet bg-violet/10",
  OK:       "text-amber bg-amber/10",
  FLOP:     "text-coral bg-coral/10",
};

const OUTCOME_LABELS: Record<string, string> = {
  TOOK_OFF: "Took off",
  GOOD: "Good",
  OK: "OK",
  FLOP: "Flop",
};

export default async function LibraryPage() {
  const session = await auth();
  const posts = session?.user?.email ? await getPosts(session.user.email) : [];

  if (posts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 px-4 text-center">
        <p className="text-text font-semibold">No posts yet</p>
        <p className="text-dim text-sm max-w-xs">
          Generate your first LinkedIn post from the Compose tab — it will appear here.
        </p>
        <Link href="/compose" className="mt-2 text-sm text-mint hover:underline">
          Start composing →
        </Link>
      </div>
    );
  }

  const unsyncedCount = posts.filter(
    (p) => p.status === "POSTED" && p.linkedinUrn && p.reactions == null,
  ).length;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 md:px-8 md:py-8">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-text">Library</h1>
        {posts.some((p) => p.status === "POSTED" && p.linkedinUrn) && (
          <SyncMetricsButton unsyncedCount={unsyncedCount} />
        )}
      </div>
      <div className="flex flex-col gap-3">
        {posts.map((post) => {
          const sel = post.selections as Record<string, string>;
          const hasMetrics = post.reactions != null;

          return (
            <div
              key={post.id}
              className="bg-surface border border-border rounded-[var(--radius-lg)] p-4 flex flex-col gap-2"
            >
              {/* Status + outcome row */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  post.status === "POSTED" ? "bg-mint/10 text-mint" : "bg-dim/10 text-dim"
                }`}>
                  {post.status}
                </span>
                {post.outcome ? (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${OUTCOME_COLORS[post.outcome] ?? ""}`}>
                    {OUTCOME_LABELS[post.outcome] ?? post.outcome}
                  </span>
                ) : (
                  post.status === "POSTED" && <RatePost postId={post.id} />
                )}
                {/* Auto-synced engagement metrics */}
                {hasMetrics && (
                  <span className="text-[10px] text-dim bg-white/5 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span>👍 {post.reactions}</span>
                    {post.commentsCount != null && post.commentsCount > 0 && (
                      <span className="ml-1">💬 {post.commentsCount}</span>
                    )}
                  </span>
                )}
                <span className="text-dim text-[10px] ml-auto">
                  {new Date(post.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              </div>

              {/* Post image preview */}
              {post.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.imageUrl}
                  alt="Post image"
                  className="w-full rounded-[var(--radius-md)] object-cover max-h-40 border border-border"
                />
              )}

              {/* Post preview */}
              <p className="text-text text-sm leading-relaxed line-clamp-3">
                {post.shipped || post.draft}
              </p>

              {/* Chips row */}
              <div className="flex flex-wrap gap-1.5 mt-1">
                {Object.entries(sel).map(([k, v]) => (
                  <span key={k} className="text-[10px] text-dim bg-white/5 px-2 py-0.5 rounded-full">
                    {v}
                  </span>
                ))}
              </div>

              {/* Footer: edit delta + permalink + sync status */}
              <div className="flex items-center justify-between mt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-dim font-mono">
                    Δ {Math.round(post.editDelta * 100)}% edited
                  </span>
                  {post.engagementSyncedAt && !hasMetrics && (
                    <span className="text-[10px] text-dim/50">(no API access)</span>
                  )}
                </div>
                {post.permalink && (
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-violet hover:underline"
                  >
                    View on LinkedIn ↗
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
