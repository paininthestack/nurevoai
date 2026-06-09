"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const OPTIONS = [
  { value: "FLOP", label: "Flop", color: "text-coral", bg: "bg-coral/10 border-coral/30" },
  { value: "OK", label: "OK", color: "text-amber", bg: "bg-amber/10 border-amber/30" },
  { value: "GOOD", label: "Good", color: "text-violet", bg: "bg-violet/10 border-violet/30" },
  { value: "TOOK_OFF", label: "Took off 🚀", color: "text-mint", bg: "bg-mint/10 border-mint/30" },
] as const;

export function RatePost({ postId }: { postId: string }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const router = useRouter();

  async function rate(outcome: string) {
    if (saving) return;
    setSaving(outcome);
    try {
      const res = await fetch("/api/outcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, outcome }),
      });
      if (res.ok) {
        setOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(null);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-dim hover:text-text hover:bg-white/10 transition-colors"
      >
        Rate how this did
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => rate(opt.value)}
          disabled={saving !== null}
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all disabled:opacity-50 ${opt.bg} ${opt.color}`}
        >
          {saving === opt.value ? "Saving…" : opt.label}
        </button>
      ))}
      <button onClick={() => setOpen(false)} className="text-[10px] text-dim hover:text-text transition-colors px-1">
        ×
      </button>
    </div>
  );
}
