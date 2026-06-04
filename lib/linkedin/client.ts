import "server-only";
import { db } from "@/lib/db";

const LINKEDIN_API = "https://api.linkedin.com";
const TOKEN_REFRESH_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const REFRESH_BUFFER_MS = 5 * 60 * 1000; // refresh 5 min before expiry

export class LinkedInAuthExpiredError extends Error {
  constructor() {
    super("LinkedIn session expired — please sign in again");
    this.name = "LinkedInAuthExpiredError";
  }
}

export class LinkedInConfigError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "LinkedInConfigError";
  }
}

export async function getAccessToken(userId: string): Promise<string> {
  const account = await db.account.findFirst({
    where: { userId, provider: "linkedin" },
    select: { access_token: true, refresh_token: true, expires_at: true },
  });

  if (!account?.access_token) {
    throw new LinkedInConfigError("No LinkedIn account linked for this user");
  }

  // Check if token needs refreshing (expires within 5 minutes)
  const expiresAtMs = account.expires_at ? account.expires_at * 1000 : 0;
  const needsRefresh = expiresAtMs > 0 && Date.now() > expiresAtMs - REFRESH_BUFFER_MS;

  if (!needsRefresh) return account.access_token;

  // Attempt refresh
  if (!account.refresh_token) throw new LinkedInAuthExpiredError();

  const params = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: account.refresh_token,
    client_id: process.env.AUTH_LINKEDIN_ID!,
    client_secret: process.env.AUTH_LINKEDIN_SECRET!,
  });

  const res = await fetch(TOKEN_REFRESH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) throw new LinkedInAuthExpiredError();

  const data = await res.json();
  const newToken: string = data.access_token;
  const newExpiry: number = Math.floor(Date.now() / 1000) + data.expires_in;

  await db.account.updateMany({
    where: { userId, provider: "linkedin" },
    data: { access_token: newToken, expires_at: newExpiry },
  });

  return newToken;
}

export function buildPersonUrn(linkedinSub: string): string {
  if (!linkedinSub) throw new LinkedInConfigError("linkedinSub missing — cannot build Person URN");
  return `urn:li:person:${linkedinSub}`;
}

export async function fetchEngagement(shareUrn: string): Promise<{ reactions: number; comments: number } | null> {
  try {
    const userId = shareUrn.split(":").pop();
    if (!userId) return null;

    // Social actions endpoint — may return 403 on self-serve tier (see DECISIONS.md)
    const res = await fetch(`${LINKEDIN_API}/v2/socialActions/${encodeURIComponent(shareUrn)}`, {
      headers: {
        "X-Restli-Protocol-Version": "2.0.0",
        // Note: requires an access token — called from route handlers that already have one
      },
    });

    if (!res.ok) return null;
    const data = await res.json();
    return {
      reactions: data.likesSummary?.totalLikes ?? 0,
      comments: data.commentsSummary?.totalFirstLevelComments ?? 0,
    };
  } catch {
    return null;
  }
}

export function linkedInFetch(path: string, accessToken: string, options: RequestInit = {}): Promise<Response> {
  return fetch(`${LINKEDIN_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-Restli-Protocol-Version": "2.0.0",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
}
