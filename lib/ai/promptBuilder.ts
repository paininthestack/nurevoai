// Pure function — no server imports, no side effects.
// Builds the Anthropic messages array for LinkedIn post generation.
// The learning loop payoff: when ≥3 rated posts exist, injects the
// user's winning recipe + top posts as voice exemplars.

import type { Selections, InsightsResult } from "@/lib/loop/types";

const SYSTEM_PROMPT = `You are a world-class LinkedIn ghostwriter. Your posts are:
- Human, specific, and confident — written in first person
- Structured with short paragraphs and real line breaks (not walls of text)
- Free of hollow phrases: "game-changer", "excited to share", "thrilled to announce", "in today's fast-paced world"
- Minimal hashtags — 2 maximum, only if genuinely relevant, placed at the end
- Focused on one clear idea per post — no listicles unless explicitly requested
- Honest and direct. Never preachy. Never over-formatted.

You write for LinkedIn professionals who want to build real influence, not vanity metrics.`;

export interface PromptInput {
  selections: Selections;
  topic: string;
  specifics: string;
  insights: InsightsResult | null;
  profileContext: string | null;
}

export interface BuiltPrompt {
  system: string;
  userMessage: string;
}

export function buildPrompt(input: PromptInput): BuiltPrompt {
  const { selections, topic, specifics, insights, profileContext } = input;

  const lines: string[] = [
    "Write a LinkedIn post with the following specification:",
    "",
    `- Audience: ${selections.audience}`,
    `- Hook / angle: ${selections.angle}`,
    `- Tone: ${selections.tone}`,
    `- Goal: ${selections.goal}`,
    `- Length: ${selections.length}`,
  ];

  if (topic) lines.push(`- Topic: ${topic}`);
  if (specifics) lines.push(`- Details / context: ${specifics}`);

  // ── Author profile context ─────────────────────────────────────────────
  if (profileContext) {
    lines.push(
      "",
      "## About the author",
      profileContext,
      "Draw on their specific experience and expertise naturally — don't force it, but use it to make the post concrete and credible."
    );
  }

  // ── Learning loop injection (≥3 rated posts) ──────────────────────────
  if (insights && insights.winningRecipe && insights.ratedPostCount >= 3) {
    const recipe = insights.winningRecipe;
    const recipeLines = Object.entries(recipe)
      .map(([dim, val]) => `  ${dim}: ${val}`)
      .join("\n");

    lines.push(
      "",
      "## What has worked best for this user so far",
      "Based on their post history, these choices have driven the most engagement:",
      recipeLines,
      "Lean into these where they fit naturally — don't force them."
    );

    if (insights.topPosts.length > 0) {
      lines.push(
        "",
        "## Voice exemplars — posts this user actually shipped (highest-performing)",
        "Match the voice, rhythm, and style of these posts. This is how they actually write:",
        ""
      );
      insights.topPosts.forEach((post, i) => {
        lines.push(`### Exemplar ${i + 1}`, post.shipped, "");
      });
    }
  }

  lines.push("", "Write only the post text. No preamble, no commentary, no title.");

  return {
    system: SYSTEM_PROMPT,
    userMessage: lines.join("\n"),
  };
}
