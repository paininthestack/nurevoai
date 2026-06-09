"use client";

import { motion } from "framer-motion";
import { useInView } from "framer-motion";
import { useRef } from "react";
import type { InsightsResult, DimensionKey, OutcomeLabel } from "@/lib/loop/types";
import type { MetricsSummary } from "./types";

const DIMENSION_LABELS: Record<DimensionKey, string> = {
  audience: "Audience",
  angle: "Hook / Angle",
  tone: "Tone",
  goal: "Goal",
  length: "Length",
};

const OUTCOME_CONFIG: Record<OutcomeLabel, { label: string; color: string; bg: string }> = {
  FLOP:     { label: "Flop",     color: "text-coral",  bg: "bg-coral/10"  },
  OK:       { label: "OK",       color: "text-amber",  bg: "bg-amber/10"  },
  GOOD:     { label: "Good",     color: "text-violet", bg: "bg-violet/10" },
  TOOK_OFF: { label: "Took off", color: "text-mint",   bg: "bg-mint/10"   },
};

const spring = { type: "spring" as const, stiffness: 320, damping: 30 };

export function InsightsClient({
  insights,
  postCount,
  metrics,
}: {
  insights: InsightsResult;
  postCount: number;
  metrics: MetricsSummary;
}) {
  const { winningRecipe, dimensionScores, editDeltaSeries, topPosts, ratedPostCount } = insights;
  const needsMore = ratedPostCount < 3;
  const hasEngagementData = metrics.autoSyncedCount > 0;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 md:px-8 md:py-8 flex flex-col gap-6">
      <h1 className="text-xl font-bold text-text">Insights</h1>

      {/* ── Stats overview ── */}
      {postCount > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Posts published" value={metrics.totalPosted} />
          <StatCard label="Posts rated" value={ratedPostCount} sub={ratedPostCount === 0 ? "rate to unlock insights" : undefined} />
          <StatCard
            label="Total reactions"
            value={hasEngagementData ? metrics.totalReactions : "—"}
            sub={hasEngagementData ? undefined : "needs LinkedIn access"}
          />
          <StatCard
            label="Avg comments"
            value={hasEngagementData ? metrics.avgComments : "—"}
            sub={hasEngagementData ? undefined : "needs LinkedIn access"}
          />
        </div>
      )}

      {/* ── Outcome distribution ── */}
      {ratedPostCount >= 1 && (
        <Section title="Outcome breakdown">
          <OutcomeDistribution
            distribution={metrics.outcomeDistribution}
            total={ratedPostCount}
          />
          {metrics.autoSyncedCount > 0 && (
            <p className="text-dim text-[10px] mt-2">
              {metrics.autoSyncedCount} of {postCount} posts have auto-synced engagement data
            </p>
          )}
        </Section>
      )}

      {/* ── Empty / building state ── */}
      {needsMore && (
        <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-6 text-center flex flex-col gap-3">
          <p className="text-3xl">◈</p>
          <p className="text-text font-semibold">Building your voice profile</p>
          <p className="text-dim text-sm leading-relaxed max-w-sm mx-auto">
            Once you have{" "}
            <span className="text-mint font-semibold">3 rated posts</span>, this screen
            will show your winning recipe — what tone, angle, and audience gets the most
            engagement for <em>you</em>.
          </p>
          <p className="text-dim text-xs">{ratedPostCount}/3 rated posts so far</p>
        </div>
      )}

      {/* ── Winning recipe ── */}
      {winningRecipe && Object.keys(winningRecipe).length > 0 && (
        <Section title="Your winning recipe">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.entries(winningRecipe) as [DimensionKey, string][]).map(([dim, val]) => (
              <div key={dim} className="bg-mint/8 border border-mint/20 rounded-[var(--radius-md)] px-3 py-2">
                <p className="text-dim text-[10px] uppercase tracking-wide">{DIMENSION_LABELS[dim]}</p>
                <p className="text-mint text-sm font-semibold mt-0.5">{val}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* ── Per-dimension bars ── */}
      {ratedPostCount >= 1 && (
        <Section title="What's working">
          {(Object.entries(dimensionScores) as [DimensionKey, typeof dimensionScores[DimensionKey]][]).map(
            ([dim, scores]) =>
              scores.length > 0 && (
                <div key={dim} className="mb-4 last:mb-0">
                  <p className="text-dim text-xs font-medium mb-2">{DIMENSION_LABELS[dim]}</p>
                  <div className="flex flex-col gap-1.5">
                    {[...scores]
                      .sort((a, b) => b.avgScore - a.avgScore)
                      .map((s, i) => (
                        <BarRow key={s.value} label={s.value} score={s.avgScore} count={s.count} delay={i * 0.06} />
                      ))}
                  </div>
                </div>
              )
          )}
        </Section>
      )}

      {/* ── Edit delta trend ── */}
      {editDeltaSeries.length > 1 && (
        <Section title="How I'm learning your voice">
          <DeltaTrend series={editDeltaSeries} />
        </Section>
      )}

      {/* ── Top posts ── */}
      {topPosts.length > 0 && (
        <Section title="Your best posts">
          {topPosts.map((p) => (
            <div key={p.id} className="bg-bg border border-border rounded-[var(--radius-md)] p-3 mb-2 last:mb-0">
              <p className="text-text text-sm leading-relaxed line-clamp-3">{p.shipped}</p>
              <p className="text-dim text-[10px] mt-2 font-mono">
                Δ {Math.round(p.editDelta * 100)}% edited
                {p.outcome && (
                  <span className={`ml-2 ${OUTCOME_CONFIG[p.outcome]?.color ?? ""}`}>
                    · {OUTCOME_CONFIG[p.outcome]?.label ?? p.outcome}
                  </span>
                )}
              </p>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-4 flex flex-col gap-1">
      <p className="text-dim text-[10px] uppercase tracking-wide">{label}</p>
      <p className="text-text text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-dim text-[10px]">{sub}</p>}
    </div>
  );
}

function OutcomeDistribution({
  distribution,
  total,
}: {
  distribution: Record<OutcomeLabel, number>;
  total: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });

  if (total === 0) return null;

  return (
    <div ref={ref} className="flex flex-col gap-2">
      {(["TOOK_OFF", "GOOD", "OK", "FLOP"] as OutcomeLabel[]).map((label, i) => {
        const count = distribution[label];
        const pct = total > 0 ? count / total : 0;
        const cfg = OUTCOME_CONFIG[label];
        return (
          <div key={label} className="flex items-center gap-3">
            <span className={`text-xs font-medium w-16 shrink-0 ${cfg.color}`}>{cfg.label}</span>
            <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${cfg.bg.replace("/10", "/60")}`}
                initial={{ width: 0 }}
                animate={inView ? { width: `${pct * 100}%` } : { width: 0 }}
                transition={{ ...spring, delay: i * 0.08 }}
              />
            </div>
            <span className="text-dim text-[10px] font-mono w-8 text-right">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-5 flex flex-col gap-3">
      <h2 className="text-text font-semibold text-sm">{title}</h2>
      {children}
    </div>
  );
}

function BarRow({ label, score, count, delay }: { label: string; score: number; count: number; delay: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });

  return (
    <div ref={ref} className="flex items-center gap-2">
      <span className="text-dim text-xs w-28 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-mint rounded-full"
          initial={{ width: 0 }}
          animate={inView ? { width: `${score * 100}%` } : { width: 0 }}
          transition={{ ...spring, delay }}
        />
      </div>
      <span className="text-dim text-[10px] font-mono w-8 text-right">{count}x</span>
    </div>
  );
}

function DeltaTrend({ series }: { series: { date: Date; delta: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });

  if (series.length < 2) return null;

  const first = series[0].delta;
  const last = series[series.length - 1].delta;
  const improved = last < first;
  const pctFirst = Math.round(first * 100);
  const pctLast = Math.round(last * 100);

  return (
    <div ref={ref} className="flex flex-col gap-3">
      <motion.p
        initial={{ opacity: 0 }}
        animate={inView ? { opacity: 1 } : {}}
        transition={{ delay: 0.3 }}
        className={`text-sm font-medium ${improved ? "text-mint" : "text-dim"}`}
      >
        {improved
          ? `Your edits dropped from ${pctFirst}% to ${pctLast}% — I'm matching your voice better.`
          : `Edits at ${pctLast}% — still learning your voice.`}
      </motion.p>
      <div className="flex items-end gap-1 h-10">
        {series.map((pt, i) => {
          const h = Math.max(4, pt.delta * 100);
          return (
            <motion.div
              key={i}
              className="flex-1 bg-violet/40 rounded-sm"
              initial={{ height: 0 }}
              animate={inView ? { height: `${h}%` } : { height: 0 }}
              transition={{ ...spring, delay: i * 0.03 }}
              title={`${Math.round(pt.delta * 100)}%`}
            />
          );
        })}
      </div>
    </div>
  );
}
