import { z } from "zod";

// TODO — when switching back to Anthropic, replace GROQ_API_KEY with:
//   ANTHROPIC_API_KEY: z.string().startsWith("sk-ant-"),
// See lib/ai/groq.ts for the full migration checklist.

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  AUTH_LINKEDIN_ID: z.string().min(1),
  AUTH_LINKEDIN_SECRET: z.string().min(1),
  GROQ_API_KEY: z.string().startsWith("gsk_"),
  NEXTAUTH_URL: z.string().url(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables — check .env.local");
}

export const env = parsed.data;
