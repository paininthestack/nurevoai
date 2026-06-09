import { describe, it, expect } from "vitest";
import { buildPrompt } from "./promptBuilder";
import type { InsightsResult, Selections } from "@/lib/loop/types";

const selections: Selections = {
  audience: "founders",
  angle: "personal story",
  tone: "conversational",
  goal: "build awareness",
  length: "medium",
};

const emptyInsights: InsightsResult = {
  dimensionScores: { audience: [], angle: [], tone: [], goal: [], length: [] },
  winningRecipe: null,
  editDeltaSeries: [],
  topPosts: [],
  ratedPostCount: 0,
};

describe("buildPrompt", () => {
  it("includes all selections in the user message", () => {
    const { userMessage } = buildPrompt({ selections, topic: "AI tools", specifics: "", insights: null, profileContext: null });
    expect(userMessage).toContain("founders");
    expect(userMessage).toContain("personal story");
    expect(userMessage).toContain("conversational");
    expect(userMessage).toContain("AI tools");
  });

  it("includes topic and specifics when provided", () => {
    const { userMessage } = buildPrompt({
      selections,
      topic: "remote work",
      specifics: "we moved fully remote in 2024",
      insights: null,
      profileContext: null,
    });
    expect(userMessage).toContain("remote work");
    expect(userMessage).toContain("we moved fully remote in 2024");
  });

  it("does NOT inject winning recipe when ratedPostCount < 3", () => {
    const { userMessage } = buildPrompt({ selections, topic: "test", specifics: "", insights: emptyInsights, profileContext: null });
    expect(userMessage).not.toContain("worked best");
    expect(userMessage).not.toContain("Voice exemplars");
  });

  it("injects winning recipe when ≥3 rated posts exist", () => {
    const insightsWithRecipe: InsightsResult = {
      ...emptyInsights,
      ratedPostCount: 3,
      winningRecipe: { audience: "founders", tone: "conversational" },
      topPosts: [],
    };
    const { userMessage } = buildPrompt({ selections, topic: "test", specifics: "", insights: insightsWithRecipe, profileContext: null });
    expect(userMessage).toContain("worked best");
    expect(userMessage).toContain("founders");
    expect(userMessage).toContain("conversational");
  });

  it("injects voice exemplars when top posts are present", () => {
    const insightsWithPosts: InsightsResult = {
      ...emptyInsights,
      ratedPostCount: 5,
      winningRecipe: { audience: "founders" },
      topPosts: [
        {
          id: "p1",
          selections,
          topic: null,
          draft: "draft text",
          shipped: "This is my best post ever about leadership.",
          editDelta: 0.1,
          outcome: "TOOK_OFF",
          createdAt: new Date(),
        },
      ],
    };
    const { userMessage } = buildPrompt({ selections, topic: "", specifics: "", insights: insightsWithPosts, profileContext: null });
    expect(userMessage).toContain("Voice exemplars");
    expect(userMessage).toContain("This is my best post ever about leadership.");
  });

  it("returns a non-empty system prompt", () => {
    const { system } = buildPrompt({ selections, topic: "", specifics: "", insights: null, profileContext: null });
    expect(system.length).toBeGreaterThan(50);
    expect(system).toContain("LinkedIn");
  });

  it("always ends user message with instruction to write only the post", () => {
    const { userMessage } = buildPrompt({ selections, topic: "test", specifics: "", insights: null, profileContext: null });
    expect(userMessage).toContain("Write only the post text");
  });
});
