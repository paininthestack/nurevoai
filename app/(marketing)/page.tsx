import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SignInButton } from "@/components/auth/SignInButton";

const FEATURES = [
  {
    icon: "✦",
    title: "Tap, don't type",
    desc: "Choose your audience, angle, tone, and goal with a tap. No prompt engineering.",
  },
  {
    icon: "◈",
    title: "Learns from your edits",
    desc: "Every change you make teaches Nurevo your voice. The more you use it, the less you edit.",
  },
  {
    icon: "↗",
    title: "Tracks what works",
    desc: "See which choices drive engagement so every post is better than the last.",
  },
];

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/compose");

  return (
    <main className="flex flex-col min-h-screen bg-bg">
      {/* Hero */}
      <section className="flex flex-col items-center justify-center flex-1 px-6 py-24 text-center gap-8">
        <div className="flex flex-col items-center gap-4">
          <Image src="/logo.svg" alt="Nurevo AI" width={80} height={80} priority />
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-text">
            Nurevo <span className="text-violet">AI</span>
          </h1>
          <p className="text-dim text-xl md:text-2xl font-medium max-w-sm">
            Build influence{" "}
            <span className="text-mint">that evolves.</span>
          </p>
        </div>

        <p className="text-dim text-base leading-relaxed max-w-md">
          Nurevo writes LinkedIn posts for you — and gets measurably better the more you
          use it. Every edit you make and every post that performs feeds back into the
          next generation.
        </p>

        <SignInButton />

        <p className="text-dim text-xs">
          Free to try &middot; No credit card &middot; LinkedIn login only
        </p>
      </section>

      {/* Feature grid */}
      <section className="px-6 pb-24 max-w-2xl mx-auto w-full">
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon, title, desc }) => (
            <div
              key={title}
              className="bg-surface border border-border rounded-[var(--radius-lg)] p-5 flex flex-col gap-2"
            >
              <span className="text-mint text-xl font-bold" aria-hidden>{icon}</span>
              <h2 className="text-text font-semibold text-sm">{title}</h2>
              <p className="text-dim text-xs leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
