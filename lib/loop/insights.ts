// Pure function — no imports from outside lib/loop/types.ts.
// Derives per-dimension scores, winning recipe, and edit-delta trend
// from the user's rated posts.

import type {
  PostInput,
  InsightsResult,
  DimensionKey,
  DimensionInsights,
  DimensionScore,
  WinningRecipe,
} from "./types";
import { OUTCOME_SCORES } from "./types";

const DIMENSIONS: DimensionKey[] = ["audience", "angle", "tone", "goal", "length"];
const MIN_RATED_FOR_RECIPE = 3;

/**
 * Derives insights from a user's post history.
 * Only POSTED posts with a non-null outcome are used for scoring.
 */
export function insights(posts: PostInput[]): InsightsResult {
  const rated = posts.filter((p) => p.outcome !== null);
  const ratedPostCount = rated.length;

  // ── Per-dimension scoring ──────────────────────────────────────────────
  const dimensionScores = computeDimensionScores(rated);

  // ── Winning recipe ─────────────────────────────────────────────────────
  const winningRecipe: WinningRecipe | null =
    ratedPostCount >= MIN_RATED_FOR_RECIPE
      ? buildWinningRecipe(dimensionScores)
      : null;

  // ── Edit-delta series ──────────────────────────────────────────────────
  const editDeltaSeries = [...posts]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((p) => ({ date: p.createdAt, delta: p.editDelta }));

  // ── Top posts by outcome (voice exemplars for promptBuilder) ───────────
  const topPosts = [...rated]
    .sort(
      (a, b) =>
        OUTCOME_SCORES[b.outcome!] - OUTCOME_SCORES[a.outcome!]
    )
    .slice(0, 2); // top 2 for prompt injection

  return { dimensionScores, winningRecipe, editDeltaSeries, topPosts, ratedPostCount };
}

function computeDimensionScores(rated: PostInput[]): DimensionInsights {
  const accumulator: Record<DimensionKey, Record<string, { total: number; count: number }>> =
    Object.fromEntries(DIMENSIONS.map((d) => [d, {}])) as any;

  for (const post of rated) {
    const score = OUTCOME_SCORES[post.outcome!];
    for (const dim of DIMENSIONS) {
      const value = post.selections[dim];
      if (!value) continue;
      if (!accumulator[dim][value]) accumulator[dim][value] = { total: 0, count: 0 };
      accumulator[dim][value].total += score;
      accumulator[dim][value].count += 1;
    }
  }

  const result = {} as DimensionInsights;
  for (const dim of DIMENSIONS) {
    result[dim] = Object.entries(accumulator[dim]).map(
      ([value, { total, count }]): DimensionScore => ({
        value,
        avgScore: total / count,
        count,
      })
    );
  }
  return result;
}

function buildWinningRecipe(dimensionScores: DimensionInsights): WinningRecipe {
  const recipe: WinningRecipe = {};
  for (const dim of DIMENSIONS) {
    const scores = dimensionScores[dim];
    if (!scores.length) continue;
    // Best-scoring value with at least 1 sample
    const best = scores.reduce((a, b) => (a.avgScore >= b.avgScore ? a : b));
    recipe[dim] = best.value;
  }
  return recipe;
}
