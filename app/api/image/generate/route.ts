import "server-only";
import { z } from "zod";
import { auth } from "@/auth";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  prompt: z.string().min(1).max(400),
});

// HuggingFace Inference Providers — requires token with "Make calls to Inference API" permission
const HF_URL =
  "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const token = process.env.HUGGINGFACE_TOKEN;
  if (!token || token === "placeholder_add_real_token") {
    return new Response("HUGGINGFACE_TOKEN not configured", { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new Response("Invalid input", { status: 400 });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50_000);

  let res: Response;
  try {
    res = await fetch(HF_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs: parsed.data.prompt }),
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timer);
    const cause = (err as Error & { cause?: Error })?.cause?.message ?? "";
    return new Response(`Network error: ${(err as Error).message} — ${cause}`, { status: 504 });
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 403) {
    return new Response(
      "HuggingFace token missing inference permission. " +
      "Go to huggingface.co/settings/tokens → edit your token → enable \"Make calls to the serverless Inference API\" → save.",
      { status: 403 },
    );
  }

  if (res.status === 503) {
    return new Response("Model is loading — wait 20 seconds and try again", { status: 503 });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return new Response(`HuggingFace error (${res.status}): ${errText.slice(0, 200)}`, { status: 502 });
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    const text = await res.text().catch(() => "");
    return new Response(`Unexpected response type (${contentType}): ${text.slice(0, 200)}`, { status: 502 });
  }

  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  return Response.json({ dataUrl: `data:${contentType};base64,${base64}` });
}
