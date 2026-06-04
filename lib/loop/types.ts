// Canonical types and constants for the learning loop.
// Imported by lib/loop/*, lib/ai/promptBuilder.ts, and all API route handlers.
// Never import from app/ or components/ here — this must stay pure.

export type OutcomeLabel = "FLOP" | "OK" | "GOOD" | "TOOK_OFF";

export const OUTCOME_SCORES: Record<OutcomeLabel, number> = {
  FLOP: 0,
  OK: 0.4,
  GOOD: 0.75,
  TOOK_OFF: 1.0,
};

export type DimensionKey = "audience" | "angle" | "tone" | "goal" | "length";

export interface Selections {
  audience: string;
  angle: string;
  tone: string;
  goal: string;
  length: string;
}

// Minimal post shape consumed by pure loop functions
export interface PostInput {
  id: string;
  selections: Selections;
  topic: string | null;
  draft: string;
  shipped: string;
  editDelta: number;
  outcome: OutcomeLabel | null;
  createdAt: Date;
}

// Per-value score entry for a single dimension option
export interface DimensionScore {
  value: string;
  avgScore: number;
  count: number;
}

// Per-dimension scoring result
export type DimensionInsights = Record<DimensionKey, DimensionScore[]>;

// The winning recipe — best-scoring option per dimension (requires ≥3 rated posts)
export type WinningRecipe = Partial<Record<DimensionKey, string>>;

export interface InsightsResult {
  dimensionScores: DimensionInsights;
  winningRecipe: WinningRecipe | null; // null until ≥3 rated posts exist
  editDeltaSeries: { date: Date; delta: number }[];
  topPosts: PostInput[]; // top 3 by outcome score, used as voice exemplars
  ratedPostCount: number;
}
