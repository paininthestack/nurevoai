"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Chip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ImagePicker } from "@/components/compose/ImagePicker";
import { JudgePanel } from "@/components/compose/JudgePanel";
import { ProfileSetup } from "@/components/profile/ProfileSetup";
import { editDelta } from "@/lib/loop/editDelta";
import { DIMENSIONS } from "@/lib/compose/dimensions";
import type { Selections, DimensionKey } from "@/lib/loop/types";

type Stage = "compose" | "generating" | "draft" | "outcome";

const spring = { type: "spring" as const, stiffness: 320, damping: 30 };
const OUTCOME_OPTIONS = [
  { value: "FLOP", label: "Flop", color: "text-coral", bg: "bg-coral/10 border-coral/30" },
  { value: "OK", label: "OK", color: "text-amber", bg: "bg-amber/10 border-amber/30" },
  { value: "GOOD", label: "Good", color: "text-violet", bg: "bg-violet/10 border-violet/30" },
  { value: "TOOK_OFF", label: "Took off 🚀", color: "text-mint", bg: "bg-mint/10 border-mint/30" },
] as const;

export default function ComposePage() {
  const { toast } = useToast();

  // Compose state
  const [stage, setStage] = useState<Stage>("compose");
  const [selections, setSelections] = useState<Partial<Selections>>({});
  const [topic, setTopic] = useState("");
  const [specifics, setSpecifics] = useState("");

  // Draft state
  const [draft, setDraft] = useState("");
  const [shipped, setShipped] = useState("");
  const [delta, setDelta] = useState(0);
  const [promptUser, setPromptUser] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);

  // Image state
  const [imageSource, setImageSource] = useState<string | null>(null);
  const [linkedinImageUrn, setLinkedinImageUrn] = useState<string | null>(null);

  // Post state (after saving to DB)
  const [postId, setPostId] = useState<string | null>(null);
  const [permalink, setPermalink] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [selectedOutcome, setSelectedOutcome] = useState<string | null>(null);
  const [savingOutcome, setSavingOutcome] = useState(false);

  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [profileDismissed, setProfileDismissed] = useState(false);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const deltaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // If this page loaded inside the LinkedIn OAuth popup, notify the opener and close
  useEffect(() => {
    if (window.opener && window.opener !== window) {
      window.opener.postMessage("nurevo:auth:success", window.location.origin);
      window.close();
    }
  }, []);

  // Check if profile context exists
  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => setHasProfile(!!data?.context))
      .catch(() => setHasProfile(false));
  }, []);

  const allSelected = DIMENSIONS.every((d) => selections[d.key]);

  const select = useCallback((dim: DimensionKey, value: string) => {
    setSelections((prev) => ({ ...prev, [dim]: value }));
  }, []);

  const handleShippedChange = useCallback(
    (value: string) => {
      setShipped(value);
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      deltaTimerRef.current = setTimeout(() => {
        setDelta(editDelta(draft, value));
      }, 250);
    },
    [draft]
  );

  // ── Generate ──────────────────────────────────────────────────────────
  async function generate() {
    if (!allSelected) { toast("Select all dimensions first", "error"); return; }
    setStage("generating");
    setDraft(""); setShipped(""); setDelta(0);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selections, topic, specifics }),
        signal: abort.signal,
      });

      if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);

      const rawUser = res.headers.get("X-Prompt-User") || "";
      setPromptUser(decodeURIComponent(rawUser));

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";
      setStage("draft");

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setDraft(full);
        setShipped(full);
      }
    } catch (err: unknown) {
      if ((err as Error)?.name === "AbortError") return;
      toast((err as Error)?.message || "Generation failed", "error");
      setStage("compose");
    }
  }

  // ── Save draft ────────────────────────────────────────────────────────
  async function saveDraft() {
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selections, topic, specifics, draft, shipped, editDelta: delta, status: "DRAFT" }),
      });
      if (!res.ok) throw new Error(await res.text());
      const post = await res.json();
      setPostId(post.id);
      toast("Draft saved");
    } catch (err: unknown) {
      toast((err as Error)?.message || "Save failed", "error");
    }
  }

  // ── Publish ───────────────────────────────────────────────────────────
  async function publish() {
    setPublishing(true);
    try {
      // If user has selected an image but it hasn't been uploaded to LinkedIn yet, do that first
      let imageUrn = linkedinImageUrn;
      let imageUrl: string | null = null;

      if (imageSource && !imageUrn) {
        try {
          const prepRes = await fetch("/api/image/prepare", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageSource }),
          });
          if (prepRes.ok) {
            const data = await prepRes.json();
            imageUrn = data.linkedinImageUrn;
            setLinkedinImageUrn(imageUrn);
            // Store original URL (non-base64 only)
            if (!imageSource.startsWith("data:")) imageUrl = imageSource;
          }
          // If image prep fails, we post without image rather than blocking publish
        } catch {
          // Non-fatal
        }
      }

      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId, selections, topic, specifics, draft, shipped,
          linkedinImageUrn: imageUrn,
          imageUrl,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setPostId(data.post.id);
      setPermalink(data.permalink);
      setStage("outcome");
      toast("Published to LinkedIn!");
    } catch (err: unknown) {
      toast((err as Error)?.message || "Publish failed", "error");
    } finally {
      setPublishing(false);
    }
  }

  // ── Save outcome ──────────────────────────────────────────────────────
  async function saveOutcome() {
    if (!postId || !selectedOutcome) return;
    setSavingOutcome(true);
    try {
      await fetch("/api/outcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, outcome: selectedOutcome }),
      });
      toast("Outcome saved — insights updated");
      reset();
    } catch {
      toast("Couldn't save outcome", "error");
    } finally {
      setSavingOutcome(false);
    }
  }

  function reset() {
    setStage("compose"); setDraft(""); setShipped(""); setDelta(0);
    setPromptOpen(false); setPostId(null); setPermalink(null); setSelectedOutcome(null);
    setImageSource(null); setLinkedinImageUrn(null);
  }

  // ─────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-bg px-4 py-6 md:px-8 md:py-8 max-w-2xl mx-auto">

      {/* Profile setup modal */}
      <AnimatePresence>
        {showProfileSetup && (
          <ProfileSetup
            onComplete={() => { setShowProfileSetup(false); setHasProfile(true); }}
            onDismiss={() => { setShowProfileSetup(false); setProfileDismissed(true); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">

        {/* ── Compose ────────────────────────────────────────────────── */}
        {stage === "compose" && (
          <motion.div key="compose" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring} className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold text-text">New post</h1>
              {hasProfile === false && !profileDismissed && (
                <button
                  onClick={() => setShowProfileSetup(true)}
                  className="text-xs text-violet hover:text-violet/80 transition-colors border border-violet/30 rounded-full px-3 py-1"
                >
                  + Add your context
                </button>
              )}
              {hasProfile === true && (
                <button
                  onClick={() => setShowProfileSetup(true)}
                  className="text-xs text-dim hover:text-text transition-colors"
                  title="Update your profile context"
                >
                  ✎ Context
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {DIMENSIONS.map((dim) => (
                <div key={dim.key} className="bg-surface border border-border rounded-[var(--radius-lg)] p-4">
                  <p className="text-dim text-xs font-medium uppercase tracking-wide mb-3">{dim.label}</p>
                  <div className="flex flex-wrap gap-2">
                    {dim.options.map((opt) => (
                      <Chip key={opt} selected={selections[dim.key] === opt} onClick={() => select(dim.key, opt)}>
                        {opt}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-4 flex flex-col gap-3">
              <div>
                <label htmlFor="topic" className="text-dim text-xs font-medium uppercase tracking-wide block mb-1.5">
                  Topic <span className="text-dim/50 normal-case">(optional)</span>
                </label>
                <input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Lessons from shipping v1"
                  suppressHydrationWarning
                  className="w-full bg-bg border border-border rounded-[var(--radius-md)] px-3 py-2 text-sm text-text placeholder:text-dim/50 focus:outline-none focus:ring-2 focus:ring-violet focus:border-transparent" />
              </div>
              <div>
                <label htmlFor="specifics" className="text-dim text-xs font-medium uppercase tracking-wide block mb-1.5">
                  Specifics <span className="text-dim/50 normal-case">(optional)</span>
                </label>
                <textarea id="specifics" value={specifics} onChange={(e) => setSpecifics(e.target.value)}
                  placeholder="Any details, stats, or angles you want included..." rows={3}
                  suppressHydrationWarning
                  className="w-full bg-bg border border-border rounded-[var(--radius-md)] px-3 py-2 text-sm text-text placeholder:text-dim/50 focus:outline-none focus:ring-2 focus:ring-violet focus:border-transparent resize-none" />
              </div>
            </div>

            <Button size="lg" onClick={generate} disabled={!allSelected} className="w-full">Generate post</Button>
            {!allSelected && <p className="text-center text-dim text-xs">Select an option in each row above</p>}
          </motion.div>
        )}

        {/* ── Generating ─────────────────────────────────────────────── */}
        {stage === "generating" && (
          <motion.div key="generating" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring}
            className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
            <PulsingHelix />
            <div className="text-center">
              <p className="text-text font-medium">Writing your post…</p>
              <p className="text-dim text-sm mt-1">Applying your selections</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => { abortRef.current?.abort(); setStage("compose"); }}>Cancel</Button>
          </motion.div>
        )}

        {/* ── Draft ──────────────────────────────────────────────────── */}
        {stage === "draft" && (
          <motion.div key="draft" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring} className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-text font-semibold">Your draft</h2>
              <div className="flex items-center gap-2">
                <DeltaBadge delta={delta} />
                <button
                  onClick={generate}
                  className="text-dim text-xs hover:text-violet transition-colors font-medium"
                  title="Generate a new post with the same settings"
                >
                  ↺ Regenerate
                </button>
                <span className="text-border text-xs">·</span>
                <button onClick={reset} className="text-dim text-xs hover:text-text transition-colors">← Start over</button>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-4">
              <textarea value={shipped} onChange={(e) => handleShippedChange(e.target.value)}
                className="w-full bg-transparent text-text text-sm leading-relaxed focus:outline-none resize-none min-h-[220px]"
                placeholder="Your post will appear here…" aria-label="Draft post — edit as needed" />
            </div>

            <ImagePicker
              postContent={shipped}
              topic={topic}
              onImageSourceChange={(src) => {
                setImageSource(src);
                if (!src) setLinkedinImageUrn(null);
              }}
            />

            <JudgePanel text={shipped} />

            {promptUser && (
              <div className="border border-border rounded-[var(--radius-md)] overflow-hidden">
                <button onClick={() => setPromptOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-dim text-xs hover:text-text transition-colors font-mono">
                  <span>see what i built</span><span>{promptOpen ? "↑" : "↓"}</span>
                </button>
                <AnimatePresence>
                  {promptOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
                      <pre className="font-mono text-xs text-dim bg-bg/60 px-4 py-3 overflow-x-auto whitespace-pre-wrap leading-relaxed border-t border-border">{promptUser}</pre>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={saveDraft}>Save draft</Button>
              <Button className="flex-1" loading={publishing} onClick={publish}>Publish to LinkedIn →</Button>
            </div>
          </motion.div>
        )}

        {/* ── Outcome capture ─────────────────────────────────────────── */}
        {stage === "outcome" && (
          <motion.div key="outcome" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="flex flex-col gap-5 items-center text-center">
            <div className="flex flex-col items-center gap-2">
              <span className="text-mint text-4xl">✓</span>
              <h2 className="text-text font-semibold text-lg">Posted to LinkedIn</h2>
              {permalink && (
                <a href={permalink} target="_blank" rel="noopener noreferrer" className="text-violet text-sm hover:underline">View post ↗</a>
              )}
            </div>

            <div className="bg-surface border border-border rounded-[var(--radius-lg)] p-5 w-full max-w-sm flex flex-col gap-4">
              <p className="text-text font-medium text-sm">How did it perform?</p>
              <p className="text-dim text-xs">This trains Nurevo to know what works for you.</p>
              <div className="grid grid-cols-2 gap-2">
                {OUTCOME_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setSelectedOutcome(opt.value)}
                    className={`px-3 py-2.5 rounded-[var(--radius-md)] text-sm font-medium border transition-all ${opt.bg} ${opt.color} ${selectedOutcome === opt.value ? "ring-2 ring-offset-2 ring-offset-surface ring-current scale-[1.02]" : "opacity-70 hover:opacity-100"}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              <Button disabled={!selectedOutcome} loading={savingOutcome} onClick={saveOutcome} className="w-full">
                Save outcome
              </Button>
              <button onClick={reset} className="text-dim text-xs hover:text-text transition-colors">Skip for now</button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

function DeltaBadge({ delta }: { delta: number }) {
  const pct = Math.round(delta * 100);
  const color = pct < 10 ? "text-mint" : pct < 40 ? "text-amber" : "text-coral";
  return (
    <motion.span key={pct} initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={spring} className={`text-xs font-mono font-semibold ${color}`}>
      {pct}% edited
    </motion.span>
  );
}

function PulsingHelix() {
  return (
    <motion.div animate={{ scale: [1, 1.07, 1], opacity: [0.65, 1, 0.65] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
      <svg width="72" height="72" viewBox="0 0 120 120" fill="none" aria-hidden>
        <defs>
          <linearGradient id="hs1" x1="54" y1="94" x2="72" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#312E81"/><stop offset="0.4" stopColor="#7C3AED"/><stop offset="1" stopColor="#10B981"/>
          </linearGradient>
          <linearGradient id="hs2" x1="66" y1="94" x2="48" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#312E81"/><stop offset="0.4" stopColor="#7C3AED"/><stop offset="1" stopColor="#10B981"/>
          </linearGradient>
        </defs>
        <path d="M 66,94 C 82,76 34,44 48,20" stroke="url(#hs2)" strokeWidth="5.8" strokeLinecap="round" fill="none"/>
        <path d="M 54,94 C 38,76 86,44 72,20" stroke="url(#hs1)" strokeWidth="5.8" strokeLinecap="round" fill="none"/>
        <circle cx="48" cy="20" r="5" fill="#10B981"/>
        <circle cx="72" cy="20" r="5" fill="#10B981"/>
      </svg>
    </motion.div>
  );
}
