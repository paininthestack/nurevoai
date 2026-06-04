# Nurevo AI

> Build Influence That Evolves

Nurevo AI writes LinkedIn posts for professionals and gets measurably better the more you use it. Every edit you make teaches it your voice. Every post that performs teaches it what works.

---

## Local development

### 1. Prerequisites

- Node.js 20+
- PostgreSQL database (Neon free tier works great)

### 2. Install

```bash
npm install
```

### 3. Environment variables

```bash
cp .env.example .env.local
# fill in all values — see sections below
```

### 4. Database setup

```bash
npm run db:migrate   # runs prisma migrate dev — requires DATABASE_URL to be set
npm run db:generate  # generates Prisma TypeScript client
```

### 5. Run

```bash
npm run dev
# → http://localhost:3000
```

---

## LinkedIn app setup (required for auth + posting)

### Step 1 — Create a LinkedIn app

1. Go to [LinkedIn Developer Portal](https://developer.linkedin.com/apps)
2. Click **Create app** → fill in name (`Nurevo AI`), company page, logo
3. Click **Create app**

### Step 2 — Add required products (under Products tab)

| Product | Why needed |
|---|---|
| **Sign In with LinkedIn using OpenID Connect** | `openid profile email` scopes + member ID (`sub` claim) |
| **Share on LinkedIn** | `w_member_social` scope for publishing posts on behalf of the user |

> Both are self-serve and approved instantly — no partner review required.

### Step 3 — OAuth 2.0 redirect URLs (under Auth tab)

Add:
- `http://localhost:3000/api/auth/callback/linkedin` (local dev)
- `https://your-app.vercel.app/api/auth/callback/linkedin` (production)

### Step 4 — Copy credentials to `.env.local`

From the **Auth** tab:
- **Client ID** → `AUTH_LINKEDIN_ID`
- **Client Secret** → `AUTH_LINKEDIN_SECRET`

---

## Vercel deployment

1. Push to GitHub and import in Vercel
2. Add all env vars from `.env.local` in the Vercel dashboard
3. Set `NEXTAUTH_URL` to your Vercel deployment URL
4. Add the Vercel URL to LinkedIn app OAuth redirect URLs
5. Deploy

---

## Available scripts

```bash
npm run dev          # start dev server
npm run build        # production build
npm run test         # run Vitest unit tests
npm run test:e2e     # run Playwright e2e
npm run db:migrate   # prisma migrate dev
npm run db:generate  # prisma generate
npm run db:studio    # prisma studio
```

---

## Tech stack

- Next.js 16 App Router + TypeScript
- Tailwind CSS v4 + Framer Motion
- Auth.js v5 (NextAuth) + LinkedIn OIDC
- PostgreSQL + Prisma
- Anthropic claude-sonnet-4-6 (streamed generation)
- Vitest + Playwright

See `DECISIONS.md` for architectural decisions and trade-offs.
