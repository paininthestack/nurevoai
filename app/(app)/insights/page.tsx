import { auth } from "@/auth";
import { db } from "@/lib/db";
import { insights } from "@/lib/loop/insights";
import type { PostInput } from "@/lib/loop/types";
import type { Post } from "@prisma/client";
import { InsightsClient } from "./InsightsClient";

async function getUserPosts(email: string): Promise<Post[]> {
  try {
    const user = await db.user.findUnique({ where: { email } });
    if (!user) return [];
    return db.post.findMany({
      where: { userId: user.id, status: "POSTED" },
      orderBy: { createdAt: "asc" },
    });
  } catch {
    return [];
  }
}

function toPostInput(p: Post): PostInput {
  const sel = p.selections as Record<string, string>;
  return {
    id: p.id,
    selections: {
      audience: sel.audience ?? "",
      angle: sel.angle ?? "",
      tone: sel.tone ?? "",
      goal: sel.goal ?? "",
      length: sel.length ?? "",
    },
    topic: p.topic,
    draft: p.draft,
    shipped: p.shipped,
    editDelta: p.editDelta,
    outcome: p.outcome as PostInput["outcome"],
    createdAt: p.createdAt,
  };
}

export default async function InsightsPage() {
  const session = await auth();
  const posts = session?.user?.email ? await getUserPosts(session.user.email) : [];
  const postInputs = posts.map(toPostInput);
  const result = insights(postInputs);

  return <InsightsClient insights={result} postCount={posts.length} />;
}
