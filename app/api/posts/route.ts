import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";

const createSchema = z.object({
  selections: z.object({
    audience: z.string(),
    angle: z.string(),
    tone: z.string(),
    goal: z.string(),
    length: z.string(),
  }),
  topic: z.string().optional().default(""),
  specifics: z.string().optional().default(""),
  draft: z.string().min(1),
  shipped: z.string().default(""),
  editDelta: z.number().min(0).max(1).default(0),
  status: z.enum(["DRAFT", "POSTED"]).default("DRAFT"),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) return new Response("User not found", { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const post = await db.post.create({
    data: { ...parsed.data, userId: user.id },
  });

  return Response.json(post, { status: 201 });
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user) return new Response("User not found", { status: 404 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as "DRAFT" | "POSTED" | null;

  const posts = await db.post.findMany({
    where: { userId: user.id, ...(status ? { status } : {}) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return Response.json(posts);
}
