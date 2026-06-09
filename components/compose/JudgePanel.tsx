"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { JudgementResult } from "@/app/api/judge/route";

const spring = { type: "spring" as const, stiffness: 320, damping: 30 };

function scoreColor(s: number) {
  if (s >= 80) return "text-mint";
  if (s >= 60) return "text-violet";
  if (s >= 40) return "text-amber";
  return "text-coral";
}

function scoreBg(s: number) {
  if (s >= 80) return "bg-mint";
  if (s >= 60) return "bg-violet";
  if (s >= 40) return "bg-amber";
  return "bg-coral";
}

function ScoreBar({ label, score, note }: { label: string; score: number; note: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-dim text-xs font-medium">{label}</span>
        <span className={`text-xs font-bold tabular-nums ${scoreColor(score)}`}>{score}</span>
      </div>
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${scoreBg(score)}`}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ ...spring, delay: 0.1 }}
        />
      </div>
      <p className="text-dim text-[11px] leading-relaxed">{note}</p>
    </div>
  );
}

interface JudgePanelProps {
  text: string;
}

export function JudgePanel({ text }: JudgePanelProps) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<JudgementResult | null>(null);
  const [expanded, setExpanded] = useState(false);

  async function analyze() {
    setState("loading");
    try {
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data: JudgementResult = await res.json();
      setResult(data);
      setState("done");
      setExpanded(true);
    } catch {
      setState("error");
    }
  }

  return (
    <div className="border border-border rounded-[var(--radius-lg)] overflow-hidden">
      <button
        onClick={state === "idle" || state === "error" ? analyze : () => setExpanded((v) => !v)}
        disabled={state === "loading" || !text.trim()}
        className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-white/3 transition-colors disabled:opacity-50"
      >
        <span className="flex items-center gap-2">
          <span className="text-violet text-base">◈</span>
          <span className="text-text font-medium">
            {state === "loading"
              ? "Analysing…"
              : state === "done" && result
              ? `Post score: ${result.overall}/100`
              : state === "error"
              ? "Analysis failed — retry"
              : "Analyse this post"}
          </span>
        </span>
        {state === "done" && (
          <span className="text-dim text-xs">{expanded ? "↑" : "↓"}</span>
        )}
      </button>

      <AnimatePresence>
        {state === "done" && result && expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 flex flex-col gap-4 border-t border-border">

              {/* Overall score */}
              <div className="flex items-center gap-3">
                <span className={`text-4xl font-bold tabular-nums ${scoreColor(result.overall)}`}>
                  {result.overall}
                </span>
                <div className="flex-1">
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${scoreBg(result.overall)}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${result.overall}%` }}
                      transition={spring}
                    />
                  </div>
                  <p className="text-dim text-[10px] mt-1">Overall score</p>
                </div>
              </div>

              {/* Dimension bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ScoreBar label="Hook" score={result.hook.score} note={result.hook.note} />
                <ScoreBar label="Clarity" score={result.clarity.score} note={result.clarity.note} />
                <ScoreBar label="Authenticity" score={result.authenticity.score} note={result.authenticity.note} />
                <ScoreBar label="Call to action" score={result.cta.score} note={result.cta.note} />
              </div>

              {/* Fixes */}
              <div className="flex flex-col gap-2">
                <p className="text-dim text-[10px] uppercase tracking-wide font-medium">How to improve</p>
                <div className="bg-violet/8 border border-violet/20 rounded-[var(--radius-md)] px-3 py-2.5">
                  <p className="text-violet text-xs font-semibold mb-0.5">Top fix</p>
                  <p className="text-text text-sm leading-relaxed">{result.topFix}</p>
                </div>
                {result.fixes.map((fix, i) => (
                  <div key={i} className="bg-white/3 border border-border rounded-[var(--radius-md)] px-3 py-2">
                    <p className="text-dim text-xs leading-relaxed">{fix}</p>
                  </div>
                ))}
              </div>

              <button
                onClick={analyze}
                className="text-dim text-xs hover:text-text transition-colors self-start"
              >
                ↺ Re-analyse
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
