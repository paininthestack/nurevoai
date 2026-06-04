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

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) return new Response("User not found", { status: 404 });
  if (!user.linkedinSub) return new Response("LinkedIn account not linked", { status: 400 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const { postId, selections, topic, specifics, draft, shipped } = parsed.data;
  const delta = editDelta(draft, shipped);

  // Get a valid LinkedIn access token (refresh if needed)
  const accessToken = await getAccessToken(user.id);
  const personUrn = buildPersonUrn(user.linkedinSub);

  // Post to LinkedIn UGC Posts API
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
    return new Response(`LinkedIn API error: ${errText}`, { status: ugcResponse.status });
  }

  const ugcData = await ugcResponse.json().catch(() => ({}));
  const linkedinUrn: string = ugcData.id || ugcData["id"] || "";
  const permalink = linkedinUrn
    ? `https://www.linkedin.com/feed/update/${linkedinUrn}`
    : null;

  // Save or update post in DB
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
