# Build Prompt — “Plume” (paste into Claude Code or Cursor)

> **How to use this:** open an empty folder in VS Code, start your AI coding agent
> (Claude Code: run `claude` in the terminal; or Cursor’s agent), and paste this whole
> file as the first instruction. Let it scaffold, then iterate section by section.
> Tell it: *“Build this in phases in the order given. After each phase, stop and show me
> what runs.”*

---

You are a senior full-stack engineer and product designer. Build a **production-ready**
web app called **Plume**. Ship clean architecture, real LinkedIn OAuth, server-side AI
generation, a real database, and a premium, motion-rich UI. Do not stub things you can
build for real. Where you must defer (e.g. LinkedIn analytics access), say so explicitly
in code comments and a `DECISIONS.md`.

## 1. What Plume is (read this twice)

Plume writes LinkedIn posts for professionals and **gets measurably better the more you
use it**. The product is not “a post generator” — it is a **learning loop**:

```
set context (taps, not prompts) → generate a finished post → user EDITS it → publish to
LinkedIn → capture the OUTCOME (engagement) → feed the edits + outcomes back into the
next generation
```

The defensible asset is the data no model provider sees: **the edit** (diff between what
the AI wrote and what the user actually posted) and **the outcome** (how it performed),
both tied to the choices that produced the post. Every part of the build must serve this
loop. If a feature doesn’t feed or use the loop, cut it.

**Scope discipline:** LinkedIn posts only. No images, no résumé tools, no other networks.
One job, done excellently.

## 2. Tech stack (use exactly this)

- **Next.js (App Router) + TypeScript + React.** Server Components by default; Client
  Components only where interactivity is needed.
- **Tailwind CSS** for styling + **Framer Motion** for all motion.
- **Auth.js (NextAuth v5)** with the **LinkedIn (OpenID Connect)** provider.
- **PostgreSQL + Prisma** (use Neon or Vercel Postgres; connection via env).
- **Server Actions / Route Handlers** for all mutations and the AI + LinkedIn calls.
- **Zod** for env + input validation. **Vitest** for unit tests, **Playwright** for one e2e.
- Deploy target: **Vercel**.

## 3. Architecture (clean separation — enforce it)

```
app/
  (marketing)/page.tsx          // logged-out landing
  (app)/
    layout.tsx                  // authed shell + bottom/side nav
    compose/page.tsx            // the composer (client)
    library/page.tsx
    insights/page.tsx
  api/
    auth/[...nextauth]/route.ts
    generate/route.ts           // server-side Anthropic call
    posts/route.ts              // create/list
    publish/route.ts            // post to LinkedIn, store URN
    outcome/route.ts            // log/sync outcome
lib/
  ai/anthropic.ts               // model client (server only)
  ai/promptBuilder.ts           // PURE: selections + learned signal -> prompt
  loop/editDelta.ts             // PURE: draft vs shipped -> 0..1
  loop/insights.ts              // PURE: posts -> per-dimension scores, best recipe, trend
  linkedin/client.ts            // OAuth token use, UGC post, social actions
  db.ts                         // Prisma client singleton
  env.ts                        // zod-validated env
components/                     // presentational + motion components
prisma/schema.prisma
DECISIONS.md
```

**Rule:** `lib/loop/*` and `lib/ai/promptBuilder.ts` are pure, dependency-free, and unit
tested. The intelligence of the product lives here, not scattered in components.

## 4. Data model (Prisma)

- `User` (id, name, email, image, linkedinSub) + Auth.js `Account`/`Session`.
- `Post`:
  - `id, userId, createdAt`
  - `selections` (Json: { audience, angle, tone, goal, length })
  - `topic, specifics`
  - `draft` (original AI output), `shipped` (final text)
  - `editDelta` (Float 0..1)
  - `status` (DRAFT | POSTED)
  - `linkedinUrn` (String?), `permalink` (String?)
  - `outcome` (enum FLOP | OK | GOOD | TOOK_OFF, nullable)
  - `metrics` (Json?: { impressions, reactions, comments, fetchedAt, source })
- Index `Post(userId, createdAt)`.

## 5. Core loop logic (implement precisely)

- **`editDelta(draft, shipped)`**: word-level normalized Levenshtein, clamped 0..1.
- **Outcome scores:** FLOP=0, OK=0.4, GOOD=0.75, TOOK_OFF=1.0.
- **`insights(posts)`** returns, from POSTED+rated posts: per-dimension average score for
  each chosen option value (with sample counts), the single best-scoring value per
  dimension (the “winning recipe”, min 1 sample, surfaced once ≥3 rated posts), the
  edit-delta series over time, and the top posts by outcome.
- **`promptBuilder(insights, selections, topic, specifics)`** — the loop’s payoff:
  - System: world-class LinkedIn ghostwriter; human, specific, confident, no clichés, no
    hashtag spam (≤2), uses real line breaks.
  - User message: the task + the selected context as a bulleted spec + topic + specifics.
  - **If ≥3 rated posts:** append the user’s winning recipe as guidance AND inject their
    1–2 highest-performing past posts as voice exemplars. This is how Plume “writes in
    your voice” — it must be real, not cosmetic.

## 6. Flows

**Auth:** “Continue with LinkedIn” → Auth.js LinkedIn OIDC. Request scopes
`openid profile email w_member_social`. Persist the LinkedIn `access_token` (and refresh
handling) in the `Account` row so the server can post on the user’s behalf. Gate the
`(app)` routes behind a session.

**Compose:** mobile-first card UI. Dimensions = Audience, Hook/angle, Tone, Goal, Length,
each a row of tappable chips; optional topic + specifics text. Once ≥3 rated posts, show a
“Use what’s working for me” button that loads the winning recipe and mark the recommended
chip per row. → **Generate** posts to `/api/generate` (server route → Anthropic, model
`claude-sonnet-4-6`, header `anthropic-version: 2023-06-01`, `x-api-key` from env). **Stream
the result** to the UI.

**Edit + publish:** show the draft in an editable field; display a live “edited X%” using
`editDelta`. On **Publish**, call `/api/publish` → LinkedIn UGC/Posts API with the user’s
token → store returned URN + permalink, save the post with `draft`, `shipped`, computed
`editDelta`, status POSTED. Also allow “Save draft”.

**Outcome:** after publish, prompt for outcome (FLOP→TOOK_OFF + optional impressions/
reactions). Where possible, auto-fetch reactions/comments via LinkedIn social actions on
the stored URN; otherwise self-report. Saving updates insights and shows a “this updates
your recommendations” confirmation.

**Insights (make the moat visible):** the winning recipe, per-dimension performance bars,
and an **edit-delta-over-time** chart with a line like *“your edits dropped from 34% to
18% — I’m matching your voice better.”* Empty state explains what’s being built.

## 7. LinkedIn specifics (get these right)

- Posting to a member’s **own** profile uses the self-serve **“Share on LinkedIn”** +
  **“Sign In with LinkedIn using OpenID Connect”** products and the **`w_member_social`**
  scope — **no partner approval required**. Implement against the UGC/Posts API
  (`POST /v2/ugcPosts` with header `X-Restli-Protocol-Version: 2.0.0`), capture the post
  URN from the response, build the permalink.
- Tokens expire ~60 days (refresh ~365); implement refresh. Respect ~100 calls/day/member.
- **Analytics caveat (document in `DECISIONS.md`):** impressions/reach on personal posts
  are **not** available via the self-serve tier; reactions/comments may require the slower
  **Community Management** tier. So build outcome capture as: auto-fetch engagement where
  the granted scopes allow, self-report otherwise. Do not block launch on full metrics.
- **Never** use unofficial scraping / session-token providers — account-ban risk.

## 8. Security & production (non-negotiable)

- API keys and LinkedIn tokens are **server-only**; never reach the client bundle.
- Zod-validate all route inputs and `process.env` (`lib/env.ts`).
- Per-user rate limit on `/api/generate`. Auth.js handles CSRF/cookies (httpOnly, secure).
- Error boundaries, graceful AI/LinkedIn fallbacks, typed results, no `any`.
- Loading/empty/error states everywhere. Accessible (labels, focus, contrast, keyboard).
- `prefers-reduced-motion` respected. Lighthouse: performance & a11y ≥ 90.

## 9. Optimisation (show craft)

- **Stream** generations (Anthropic streaming → UI) for instant perceived response.
- Optimistic UI on publish/outcome; React Suspense for data; memoize insights.
- Server Components for data fetching; ship minimal client JS.
- Cache the user’s computed insights; recompute only on new rated post.
- Debounce the live edit-delta; lazy-load the Insights charts.

## 10. Motion & flow (premium, Apple-like — not flashy)

Use Framer Motion with a consistent language: spring transitions
(`stiffness ~320, damping ~30`), 180–360ms, ease-out; nothing bouncy or slow.
- Chip select: subtle scale + color fill.
- Stage changes (form → generating → draft): shared-layout / cross-fade + slide.
- Generating: a calm pulsing/orbiting mark (the logo feather), staged status lines.
- Draft → published: a satisfying confirate-but-restrained transition; toast slides up.
- Insights bars and the edit-delta line **animate in** on view (staggered).
- Page/tab transitions: quick fade-slide. Honor reduced-motion (instant, no transform).

## 11. Brand

- **Name:** **Plume.** (A plume = a feather/quill → writing; a plume also *rises* → reach
  and growth. Premium, short, ownable.) *Verify domain + trademark before launch; backup
  names: “Cadence”, “Lume”.*
- **Tagline:** *Write the post. We’ll learn what works.*
- **Logo:** feather mark in a mint→violet gradient with a violet ink-point nib. Save the
  asset below as `public/logo.svg` (app icon / favicon) and use the lockup in the header.
- **Palette (dark, premium):** bg `#0B0B0F` / surfaces `#16161F`; text `#F4F4F7`,
  dim `#A0A0AD`; **mint `#34E0A1`** (primary/“what works”), **violet `#A78BFF`**
  (secondary/AI), coral `#F0795E` (negative/flop), amber `#FFC55E`.
- **Type:** display/UI = **Outfit** (or Sora); mono = **JetBrains Mono** for the
  “see what I built” prompt-reveal. Generous spacing, large radii (14–28px), soft shadows.

### `public/logo.svg` (app icon)
```svg
<svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="pl" x1="48" y1="90" x2="76" y2="26" gradientUnits="userSpaceOnUse">
      <stop stop-color="#27C39A"/><stop offset="0.55" stop-color="#34E0A1"/><stop offset="1" stop-color="#A78BFF"/>
    </linearGradient>
    <linearGradient id="tile" x1="0" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
      <stop stop-color="#1A1A24"/><stop offset="1" stop-color="#0D0D13"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.46" r="0.5">
      <stop stop-color="#34E0A1" stop-opacity="0.35"/><stop offset="1" stop-color="#34E0A1" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="120" height="120" rx="28" fill="url(#tile)"/>
  <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="27.25" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>
  <circle cx="60" cy="56" r="40" fill="url(#glow)"/>
  <g stroke="url(#pl)" stroke-linecap="round" fill="none">
    <path d="M54 90 L72 28" stroke-width="5"/>
    <g stroke-width="4.4">
      <path d="M56.2 82.6 L62.6 77.8"/><path d="M56.2 82.6 L49.8 77.8"/>
      <path d="M58.7 73.9 L69.1 66.1"/><path d="M58.7 73.9 L48.3 66.1"/>
      <path d="M61.2 65.2 L74.0 55.6"/><path d="M61.2 65.2 L48.4 55.6"/>
      <path d="M63.7 56.5 L76.5 46.9"/><path d="M63.7 56.5 L50.9 46.9"/>
      <path d="M66.2 47.8 L75.8 40.6"/><path d="M66.2 47.8 L56.6 40.6"/>
      <path d="M68.8 39.2 L75.2 34.4"/><path d="M68.8 39.2 L62.4 34.4"/>
    </g>
  </g>
  <circle cx="72" cy="28" r="3.6" fill="#C9B8FF"/>
</svg>
```

## 12. Environment

```
DATABASE_URL=postgres://...
AUTH_SECRET=<openssl rand -base64 32>
AUTH_LINKEDIN_ID=<from LinkedIn developer app>
AUTH_LINKEDIN_SECRET=<from LinkedIn developer app>
ANTHROPIC_API_KEY=sk-ant-...
NEXTAUTH_URL=http://localhost:3000   # set to the prod URL on Vercel
```
Provide `.env.example`, a `README.md` (local run + Vercel deploy + LinkedIn app setup:
add “Sign In with LinkedIn using OpenID Connect” + “Share on LinkedIn” products, set the
OAuth redirect to `/api/auth/callback/linkedin`), and `DECISIONS.md`.

## 13. Build order (do in phases, stop after each)

1. **Scaffold** — Next + TS + Tailwind + Framer Motion + Prisma + Auth.js; env validation; brand tokens; logo in place; the design-system primitives (Button, Chip, Card, Toast).
2. **Auth** — LinkedIn OIDC login, session-gated app shell, nav, landing page.
3. **Loop core** — `editDelta`, `insights`, `promptBuilder` as pure modules **with unit tests** before any UI wiring.
4. **Compose + generate** — card UI, `/api/generate` with streaming, draft screen with live edit-delta and the “see what I built” reveal.
5. **Persist + publish** — Prisma models, save posts, `/api/publish` to LinkedIn, store URN/permalink.
6. **Outcome + Insights** — outcome capture (auto where allowed, else self-report), Insights screen with animated bars + edit-delta trend + winning recipe + “Use what’s working for me”.
7. **Polish** — motion pass, loading/empty/error states, a11y, reduced-motion, Lighthouse, one Playwright e2e of the full loop, README + DECISIONS.

## 14. Acceptance criteria

- I can log in with LinkedIn, compose with taps (no prompt writing), generate a streamed
  post, edit it, publish it to my real LinkedIn profile, and see its permalink stored.
- After ~3 logged posts, Insights shows a winning recipe and an edit-delta trend, and the
  next generation visibly uses my voice (recipe + exemplars in the prompt).
- No secret ever appears in the client bundle. `lib/loop/*` has passing unit tests.
- It builds clean on Vercel and scores ≥90 Lighthouse performance + a11y.
```
