import type { OutcomeLabel } from "@/lib/loop/types";

interface EngagementPoint {
  reactions: number;
  comments: number;
}

// Weighted engagement score — comments count 2x reactions (higher intent signal)
function engagementScore(p: EngagementPoint): number {
  return p.reactions + p.comments * 2;
}

// Map engagement to an outcome label.
// - First 1-2 posts: absolute bootstrap thresholds (no history yet)
// - 3+ posts: percentile rank within the user's own post history
export function computeAutoOutcome(
  current: EngagementPoint,
  history: EngagementPoint[],
): OutcomeLabel {
  const score = engagementScore(current);

  if (history.length < 3) {
    if (score === 0) return "FLOP";
    if (score < 5) return "OK";
    if (score < 20) return "GOOD";
    return "TOOK_OFF";
  }

  const scores = history.map(engagementScore).sort((a, b) => a - b);
  const rank = scores.filter((s) => s <= score).length / scores.length;

  if (rank <= 0.25) return "FLOP";
  if (rank <= 0.60) return "OK";
  if (rank <= 0.85) return "GOOD";
  return "TOOK_OFF";
}
