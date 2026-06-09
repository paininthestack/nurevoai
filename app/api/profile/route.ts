import "server-only";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) return new Response("Unauthorized", { status: 401 });

  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  return Response.json(profile ?? null);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body) return new Response("Invalid input", { status: 400 });

  const { headline, context, judgeGoal } = body as {
    headline?: string;
    context?: string;
    judgeGoal?: string;
  };

  const profile = await db.userProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, headline, context, judgeGoal },
    update: {
      ...(headline !== undefined && { headline }),
      ...(context !== undefined && { context }),
      ...(judgeGoal !== undefined && { judgeGoal }),
    },
  });

  return Response.json(profile);
}
