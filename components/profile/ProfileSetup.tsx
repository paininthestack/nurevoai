"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/Button";

const spring = { type: "spring" as const, stiffness: 320, damping: 30 };

interface Props {
  onComplete: () => void;
  onDismiss: () => void;
}

export function ProfileSetup({ onComplete, onDismiss }: Props) {
  const [resumeText, setResumeText] = useState("");
  const [judgeGoal, setJudgeGoal] = useState("");
  const [state, setState] = useState<"idle" | "extracting" | "saving" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function save() {
    if (!resumeText.trim() && !judgeGoal.trim()) {
      setErrorMsg("Paste your resume or fill in your goal — at least one is required.");
      return;
    }
    setErrorMsg("");

    try {
      let context: string | undefined;
      let headline: string | undefined;

      if (resumeText.trim()) {
        setState("extracting");
        const extractRes = await fetch("/api/profile/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: resumeText }),
        });
        if (!extractRes.ok) throw new Error(await extractRes.text());
        const extracted = await extractRes.json();
        context = extracted.context;
        headline = extracted.headline;
      }

      setState("saving");
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context, headline, judgeGoal: judgeGoal.trim() || undefined }),
      });

      setState("done");
      setTimeout(onComplete, 600);
    } catch (err: unknown) {
      setErrorMsg((err as Error)?.message || "Something went wrong");
      setState("error");
    }
  }

  const busy = state === "extracting" || state === "saving";
  const statusLabel =
    state === "extracting"
      ? "Extracting your context…"
      : state === "saving"
      ? "Saving…"
      : state === "done"
      ? "Done!"
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 px-4">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={spring}
        className="w-full max-w-lg bg-surface border border-border rounded-[var(--radius-lg)] p-6 flex flex-col gap-5 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-text font-bold text-lg">Set up your context</h2>
            <p className="text-dim text-sm mt-1">
              Posts generated with your background are far more specific and credible.
            </p>
          </div>
          <button onClick={onDismiss} className="text-dim hover:text-text transition-colors text-xl leading-none mt-0.5">
            ×
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-dim text-xs font-medium uppercase tracking-wide">
            Paste your resume or LinkedIn About section
          </label>
          <textarea
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            rows={7}
            placeholder="Paste your resume, LinkedIn About section, or any career summary here. Claude will extract your role, experience, skills, and achievements to personalise every post it writes for you."
            className="w-full bg-bg border border-border rounded-[var(--radius-md)] px-3 py-2.5 text-sm text-text placeholder:text-dim/40 focus:outline-none focus:ring-2 focus:ring-violet focus:border-transparent resize-none leading-relaxed"
            disabled={busy}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-dim text-xs font-medium uppercase tracking-wide">
            What do you want your posts to achieve?
          </label>
          <input
            type="text"
            value={judgeGoal}
            onChange={(e) => setJudgeGoal(e.target.value)}
            placeholder="e.g. Get consulting leads from startup founders, build thought leadership in fintech"
            className="w-full bg-bg border border-border rounded-[var(--radius-md)] px-3 py-2 text-sm text-text placeholder:text-dim/40 focus:outline-none focus:ring-2 focus:ring-violet focus:border-transparent"
            disabled={busy}
          />
          <p className="text-dim text-[11px]">Used by the AI judge to evaluate your posts against your actual goal.</p>
        </div>

        <AnimatePresence>
          {errorMsg && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-coral text-sm"
            >
              {errorMsg}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onDismiss} disabled={busy}>
            Skip for now
          </Button>
          <Button className="flex-1" loading={busy} onClick={save}>
            {statusLabel ?? "Save context"}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
