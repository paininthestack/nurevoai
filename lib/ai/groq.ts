import "server-only";
import Groq from "groq-sdk";

// ─── AI Provider: Groq (temporary) ──────────────────────────────────────────
//
// TODO — Switch back to Anthropic once subscription is active:
//   1. Run: npm uninstall groq-sdk && npm install @anthropic-ai/sdk
//   2. Restore lib/ai/anthropic.ts (see git history)
//   3. Update app/api/generate/route.ts to use anthropic.messages.stream()
//   4. Update lib/env.ts: GROQ_API_KEY → ANTHROPIC_API_KEY (startsWith "sk-ant-")
//   5. Update Vercel env var: GROQ_API_KEY → ANTHROPIC_API_KEY
//   6. Recommended model: claude-sonnet-4-6 (better voice matching than LLaMA)
//
// ────────────────────────────────────────────────────────────────────────────

const globalForGroq = globalThis as unknown as { groq: Groq };

export const groq = globalForGroq.groq ?? new Groq({ apiKey: process.env.GROQ_API_KEY });

if (process.env.NODE_ENV !== "production") globalForGroq.groq = groq;

// Best available Groq model for long-form professional writing
export const GENERATION_MODEL = "llama-3.3-70b-versatile" as const;
