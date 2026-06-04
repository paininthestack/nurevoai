# Nurevo AI — Architecture Decisions

## LinkedIn Analytics Access (Phase 6)

**Decision:** Outcome capture is self-reported first; auto-fetch where scopes allow.

**Why:** Impressions and reach on personal LinkedIn posts are not available via the
self-serve API tier (only available to LinkedIn Marketing API partners). Reactions and
comments *may* be fetchable via the `GET /v2/socialActions/{shareUrn}` endpoint under
the `w_member_social` scope — we attempt it and fall back to user self-report if the
call returns 403. This means engagement data will be partially self-reported at launch.

**Impact:** The learning loop still works because outcome labels (FLOP/OK/GOOD/TOOK_OFF)
are user-applied; the numeric scores derived from them are what drive the insights.
Full engagement metrics are a nice-to-have, not a blocker.

---

## Rate Limiting on /api/generate (Phase 4)

**Decision:** Postgres-backed per-user rate limit (max 20 generations per 24h window).

**Why:** No additional service (Redis, Vercel KV) needed. We track generation count by
checking recent `Post` rows with `status = 'DRAFT'` or newer within a 24h window.
A simple `COUNT` query before each generation is acceptable latency at early scale.

**Trade-off:** Under extreme load (thousands of concurrent users), this adds a DB round
trip per generation. At that scale, migrate to Vercel KV. For now, simplicity wins.

---

## LinkedIn Token Refresh (Phase 5)

**Decision:** Access tokens expire ~60 days; refresh tokens ~365 days. We refresh
proactively in `lib/linkedin/client.ts` before each API call if `expires_at` is within
5 minutes of expiry. If the refresh token is expired, we throw `LinkedInAuthExpiredError`
and the client is prompted to re-authenticate via the sign-in flow.

**Trade-off:** We cannot refresh entirely silently in the background because Auth.js v5
does not have a built-in LinkedIn token refresh hook. The refresh is triggered
synchronously on the first API call after expiry.

---

## AI Provider: Groq (temporary — migrate to Anthropic)

**Decision:** Using **Groq** (`llama-3.3-70b-versatile`) as the AI provider at launch
instead of Anthropic Claude, due to no active Anthropic subscription.

**Why Groq works:** OpenAI-compatible streaming API, generous free tier, ~2–4s
generation vs ~10–15s for Claude. Output quality is very good for LinkedIn posts.

**Migration checklist (when Anthropic subscription is active):**
1. `npm uninstall groq-sdk && npm install @anthropic-ai/sdk`
2. Restore `lib/ai/anthropic.ts` (or see `lib/ai/groq.ts` for the singleton pattern)
3. Update `app/api/generate/route.ts` — use `anthropic.messages.stream()`
4. Update `lib/env.ts` — `GROQ_API_KEY` → `ANTHROPIC_API_KEY` (`startsWith("sk-ant-")`)
5. Update Vercel env var and `.env.local`
6. Recommended model: `claude-sonnet-4-6` — better voice matching and nuance

**Why Claude is the long-term target:** The voice exemplar injection (Phase 6)
and winning recipe prompting is fine-tuned for Claude's instruction-following.
LLaMA follows it well but Claude will handle the nuanced persona shaping better
at scale.

---

## Streaming Strategy

**Decision:** AI stream → Next.js Route Handler → browser via `ReadableStream`
+ `text/plain` chunked. The route handler exports `runtime = 'nodejs'` and
`dynamic = 'force-dynamic'` to prevent Vercel edge buffering. Stream abort is
wired to the request signal.

---

## App Name: Nurevo AI

**Decision:** App named **Nurevo AI** — derived from *nurture* + *evolve*.
The product nurtures your LinkedIn voice and evolves it with every post.

**Tagline:** *Build Influence That Evolves*

**Logo:** Dual-strand helix mark — two interweaving paths rising from a shared
origin (indigo) to twin mint nodes at the top. The strands represent the AI voice
and the human voice learning each other. The rising trajectory = evolving influence.

**Naming history:** Plume (spec original) → conflicted with Plum brand.
Lume → existing hosted service. Deltr → user preferred a more intuitive name.
Nurevo AI = final, derived from the product's core promise.

*Verify trademark and domain before public launch.*
