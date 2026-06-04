import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { getAccessToken, buildPersonUrn, linkedInFetch } from "@/lib/linkedin/client";
import { editDelta } from "@/lib/loop/editDelta";

const schema = z.object({
  postId: z.string().optional(),
  selections: z.object({
    audience: z.string(),
    angle: z.string(),
    tone: z.string(),
    goal: z.string(),
    length: z.string(),
  }),
  topic: z.string().default(""),
  specifics: z.string().default(""),
  draft: z.string().min(1),
  shipped: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  // Find user — create if missing (handles first-time after adapter re-enable)
  let user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) {
    return new Response(
      "Session exists but no database record found — please sign out and sign in again to refresh your account.",
      { status: 400 }
    );
  }

  // If linkedinSub missing, recover it from the Account table
  if (!user.linkedinSub) {
    const account = await db.account.findFirst({
      where: { userId: user.id, provider: "linkedin" },
      select: { providerAccountId: true },
    });
    if (account?.providerAccountId) {
      user = await db.user.update({
        where: { id: user.id },
        data: { linkedinSub: account.providerAccountId },
      });
    } else {
      return new Response(
        "LinkedIn account not linked — please sign out and sign in again to reconnect.",
        { status: 400 }
      );
    }
  }

  const { postId, selections, topic, specifics, draft, shipped } = parsed.data;
  const delta = editDelta(draft, shipped);

  let accessToken: string;
  try {
    accessToken = await getAccessToken(user.id);
  } catch (err: unknown) {
    return new Response(
      `LinkedIn token error: ${(err as Error).message} — please sign out and sign in again.`,
      { status: 400 }
    );
  }

  const personUrn = buildPersonUrn(user.linkedinSub!);

  const ugcResponse = await linkedInFetch("/v2/ugcPosts", accessToken, {
    method: "POST",
    body: JSON.stringify({
      author: personUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: shipped },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }),
  });

  if (!ugcResponse.ok) {
    const errText = await ugcResponse.text();
    console.error("[publish] LinkedIn API error:", ugcResponse.status, errText);
    return new Response(`LinkedIn API error (${ugcResponse.status}): ${errText}`, {
      status: ugcResponse.status,
    });
  }

  const ugcData = await ugcResponse.json().catch(() => ({}));
  const linkedinUrn: string = ugcData.id ?? "";
  const permalink = linkedinUrn
    ? `https://www.linkedin.com/feed/update/${linkedinUrn}`
    : null;

  let post;
  if (postId) {
    post = await db.post.update({
      where: { id: postId, userId: user.id },
      data: { shipped, editDelta: delta, status: "POSTED", linkedinUrn, permalink: permalink ?? undefined },
    });
  } else {
    post = await db.post.create({
      data: {
        userId: user.id,
        selections,
        topic,
        specifics,
        draft,
        shipped,
        editDelta: delta,
        status: "POSTED",
        linkedinUrn,
        permalink: permalink ?? undefined,
      },
    });
  }

  return Response.json({ post, permalink });
}
