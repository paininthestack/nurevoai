import "server-only";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  getAccessToken,
  buildPersonUrn,
  registerImageUpload,
  uploadImageBinary,
} from "@/lib/linkedin/client";

const schema = z.object({
  // Either a public URL (Pollinations, Unsplash, etc.) or a base64 data URI
  imageSource: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const { imageSource } = parsed.data;

  const user = await db.user.findUnique({ where: { email: session.user.email } });
  if (!user?.linkedinSub) return new Response("LinkedIn account not linked", { status: 400 });

  let accessToken: string;
  try {
    accessToken = await getAccessToken(user.id);
  } catch (err: unknown) {
    return new Response(`LinkedIn token error: ${(err as Error).message}`, { status: 400 });
  }

  // Fetch binary image data
  let buffer: Buffer;
  try {
    if (imageSource.startsWith("data:")) {
      // base64 data URI — decode directly
      const base64 = imageSource.split(",")[1];
      if (!base64) return new Response("Invalid base64 data", { status: 400 });
      buffer = Buffer.from(base64, "base64");
    } else {
      // URL — fetch the image
      const imgRes = await fetch(imageSource, { signal: AbortSignal.timeout(15_000) });
      if (!imgRes.ok) return new Response("Could not fetch image", { status: 400 });
      const arrayBuf = await imgRes.arrayBuffer();
      buffer = Buffer.from(arrayBuf);
    }
  } catch {
    return new Response("Image fetch failed", { status: 400 });
  }

  if (buffer.length > 5 * 1024 * 1024) {
    return new Response("Image too large (max 5 MB)", { status: 400 });
  }

  const personUrn = buildPersonUrn(user.linkedinSub);
  const slot = await registerImageUpload(personUrn, accessToken);
  if (!slot) return new Response("LinkedIn image registration failed", { status: 502 });

  const uploaded = await uploadImageBinary(slot.uploadUrl, buffer, accessToken);
  if (!uploaded) return new Response("LinkedIn image upload failed", { status: 502 });

  return Response.json({ linkedinImageUrn: slot.assetUrn });
}
