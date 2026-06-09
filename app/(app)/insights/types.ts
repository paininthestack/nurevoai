import type { OutcomeLabel } from "@/lib/loop/types";

export interface MetricsSummary {
  totalPosted: number;
  totalReactions: number;
  totalComments: number;
  avgReactions: number;
  avgComments: number;
  outcomeDistribution: Record<OutcomeLabel, number>;
  autoSyncedCount: number;
}
