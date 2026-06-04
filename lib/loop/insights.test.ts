import { describe, it, expect } from "vitest";
import { insights } from "./insights";
import type { PostInput } from "./types";

const base = {
  topic: "leadership",
  draft: "draft text",
  shipped: "shipped text",
  editDelta: 0.2,
};

const sel = (audience: string, angle: string, tone: string, goal: string, length: string) => ({
  audience, angle, tone, goal, length,
});

function makePost(overrides: Partial<PostInput> & { id: string }): PostInput {
  return {
    ...base,
    selections: sel("founders", "story", "conversational", "awareness", "medium"),
    outcome: null,
    createdAt: new Date("2026-01-01"),
    ...overrides,
  };
}

describe("insights", () => {
  it("returns empty results for no posts", () => {
    const result = insights([]);
    expect(result.ratedPostCount).toBe(0);
    expect(result.winningRecipe).toBeNull();
    expect(result.topPosts).toHaveLength(0);
  });

  it("winningRecipe is null with fewer than 3 rated posts", () => {
    const posts = [
      makePost({ id: "1", outcome: "GOOD" }),
      makePost({ id: "2", outcome: "OK" }),
    ];
    const result = insights(posts);
    expect(result.winningRecipe).toBeNull();
    expect(result.ratedPostCount).toBe(2);
  });

  it("winningRecipe is returned once ≥3 rated posts exist", () => {
    const posts = [
      makePost({ id: "1", outcome: "TOOK_OFF" }),
      makePost({ id: "2", outcome: "GOOD" }),
      makePost({ id: "3", outcome: "FLOP" }),
    ];
    const result = insights(posts);
    expect(result.winningRecipe).not.toBeNull();
  });

  it("winning recipe picks the highest-scoring dimension value", () => {
    const posts = [
      makePost({ id: "1", outcome: "TOOK_OFF", selections: sel("founders", "story", "conversational", "awareness", "medium") }),
      makePost({ id: "2", outcome: "TOOK_OFF", selections: sel("founders", "story", "conversational", "awareness", "medium") }),
      makePost({ id: "3", outcome: "FLOP",     selections: sel("executives", "data", "formal", "leads", "long") }),
    ];
    const result = insights(posts);
    expect(result.winningRecipe?.audience).toBe("founders");
    expect(result.winningRecipe?.tone).toBe("conversational");
  });

  it("topPosts returns up to 2 highest-outcome posts", () => {
    const posts = [
      makePost({ id: "1", outcome: "FLOP" }),
      makePost({ id: "2", outcome: "TOOK_OFF" }),
      makePost({ id: "3", outcome: "GOOD" }),
      makePost({ id: "4", outcome: "OK" }),
    ];
    const result = insights(posts);
    expect(result.topPosts).toHaveLength(2);
    expect(result.topPosts[0].outcome).toBe("TOOK_OFF");
    expect(result.topPosts[1].outcome).toBe("GOOD");
  });

  it("editDeltaSeries is sorted chronologically", () => {
    const posts = [
      makePost({ id: "1", createdAt: new Date("2026-03-01"), editDelta: 0.5 }),
      makePost({ id: "2", createdAt: new Date("2026-01-01"), editDelta: 0.8 }),
      makePost({ id: "3", createdAt: new Date("2026-02-01"), editDelta: 0.3 }),
    ];
    const result = insights(posts);
    const deltas = result.editDeltaSeries.map((e) => e.delta);
    expect(deltas).toEqual([0.8, 0.3, 0.5]);
  });

  it("unrated posts are excluded from dimension scoring", () => {
    const posts = [
      makePost({ id: "1", outcome: null }),
      makePost({ id: "2", outcome: null }),
    ];
    const result = insights(posts);
    expect(result.ratedPostCount).toBe(0);
    for (const dim of Object.values(result.dimensionScores)) {
      expect(dim).toHaveLength(0);
    }
  });
});
