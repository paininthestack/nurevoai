"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ImagePickerProps {
  postContent: string;
  topic: string;
  onImageSourceChange: (src: string | null) => void;
}

const spring = { type: "spring" as const, stiffness: 320, damping: 30 };

function buildAiPrompt(postContent: string, topic: string): string {
  const gist = postContent.replace(/\n+/g, " ").trim().slice(0, 70);
  const subject = topic ? `${topic}: ${gist.slice(0, 40)}` : gist;
  return `${subject} — minimal professional LinkedIn visual, soft light`;
}

function buildSearchKeywords(postContent: string, topic: string): string {
  return topic || postContent.split(/\s+/).slice(0, 4).join(" ");
}


function unsplashUrl(query: string): string {
  return `https://source.unsplash.com/1200x628/?${encodeURIComponent(query)},business,professional`;
}

export function ImagePicker({ postContent, topic, onImageSourceChange }: ImagePickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"generate" | "search" | "upload">("generate");

  // AI generate
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Stock search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoadingSrc, setSearchLoadingSrc] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  // Shared state
  const [previewSrc, setPreviewSrc] = useState<string | null>(null); // confirmed image URL
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleOpen() {
    if (!open) {
      setAiPrompt(buildAiPrompt(postContent, topic));
      setSearchQuery(buildSearchKeywords(postContent, topic));
    }
    setOpen((v) => !v);
  }

  // ── AI Generate via HuggingFace FLUX.1-schnell ────────────────────────────
  async function generate() {
    if (!aiPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    setError(null);
    setPreviewSrc(null);
    onImageSourceChange(null);

    try {
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });

      if (res.status === 503) {
        // Model is warming up — auto-retry after 20s
        setError("Model is warming up — retrying in 20 seconds…");
        setTimeout(() => generate(), 20_000);
        return;
      }

      if (!res.ok) {
        const msg = await res.text();
        setError(msg || "Generation failed — try again or use Stock Photos");
        return;
      }

      const { dataUrl } = await res.json();
      setPreviewSrc(dataUrl);
      onImageSourceChange(dataUrl);
    } catch {
      setError("Network error — try again");
    } finally {
      setAiLoading(false);
    }
  }

  function regenerateAi() {
    generate();
  }

  // ── Stock photo search ─────────────────────────────────────────────────────
  function searchStock() {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setError(null);
    setPreviewSrc(null);
    onImageSourceChange(null);
    setSearchLoadingSrc(`${unsplashUrl(searchQuery)}&bust=${Date.now()}`);
  }

  function handleSearchLoad() {
    setSearchLoading(false);
    if (searchLoadingSrc) {
      setPreviewSrc(searchLoadingSrc);
      onImageSourceChange(searchLoadingSrc);
    }
  }

  function handleSearchError() {
    setSearchLoading(false);
    setError("Couldn't load a stock photo — try different keywords");
  }

  // ── Upload ─────────────────────────────────────────────────────────────────
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError("File too large — max 5 MB"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      setPreviewSrc(src);
      onImageSourceChange(src);
      setError(null);
    };
    reader.readAsDataURL(file);
  }

  function removeImage() {
    setPreviewSrc(null);
    setSearchLoadingSrc(null);
    onImageSourceChange(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const isLoading = aiLoading || searchLoading;
  const hasImage = !!previewSrc;

  return (
    <div className="border border-border rounded-[var(--radius-lg)] overflow-hidden">
      {/* Hidden img for stock photo preloading */}
      {searchLoadingSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={searchLoadingSrc} alt="" onLoad={handleSearchLoad} onError={handleSearchError} className="hidden" />
      )}

      <button
        onClick={handleOpen}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-dim hover:text-text transition-colors bg-surface"
      >
        <span className="flex items-center gap-2">
          <span className="text-base">🖼</span>
          <span className="font-medium">{hasImage ? "Image attached" : "Add image (optional)"}</span>
          {hasImage && <span className="text-mint text-xs font-mono">✓ ready</span>}
        </span>
        <span className="font-mono text-xs">{open ? "↑" : "↓"}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="border-t border-border"
          >
            <div className="p-4 flex flex-col gap-4 bg-bg/60">
              {/* Tabs */}
              <div className="flex gap-1 bg-surface border border-border rounded-[var(--radius-md)] p-1 w-fit">
                {(["generate", "search", "upload"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => { setTab(t); setError(null); }}
                    className={`px-3 py-1 text-xs font-medium rounded-[var(--radius-sm)] transition-all ${
                      tab === t ? "bg-violet text-white" : "text-dim hover:text-text"
                    }`}
                  >
                    {t === "generate" ? "AI Generate" : t === "search" ? "Stock Photos" : "Upload"}
                  </button>
                ))}
              </div>

              {/* AI Generate */}
              {tab === "generate" && (
                <div className="flex flex-col gap-2">
                  <label className="text-dim text-[10px] uppercase tracking-wide">Image prompt</label>
                  <div className="flex gap-2">
                    <input
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && generate()}
                      placeholder="Describe the image…"
                      disabled={aiLoading}
                      className="flex-1 bg-surface border border-border rounded-[var(--radius-md)] px-3 py-2 text-sm text-text placeholder:text-dim/50 focus:outline-none focus:ring-2 focus:ring-violet disabled:opacity-50"
                    />
                    <button
                      onClick={generate}
                      disabled={!aiPrompt.trim() || aiLoading}
                      className="px-4 py-2 bg-violet text-white text-sm font-medium rounded-[var(--radius-md)] hover:bg-violet/90 disabled:opacity-50 transition-colors whitespace-nowrap flex items-center gap-2"
                    >
                      {aiLoading && <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                      {aiLoading ? "Generating…" : "Generate"}
                    </button>
                  </div>
                  {aiLoading ? (
                    <p className="text-dim text-[10px] animate-pulse">Generating with FLUX.1 — takes 15-30 seconds…</p>
                  ) : (
                    <p className="text-dim text-[10px]">Free · powered by FLUX.1-schnell · no API key needed</p>
                  )}
                </div>
              )}

              {/* Stock Photos */}
              {tab === "search" && (
                <div className="flex flex-col gap-2">
                  <label className="text-dim text-[10px] uppercase tracking-wide">Search keywords</label>
                  <div className="flex gap-2">
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && searchStock()}
                      placeholder="e.g. leadership, startup, team"
                      className="flex-1 bg-surface border border-border rounded-[var(--radius-md)] px-3 py-2 text-sm text-text placeholder:text-dim/50 focus:outline-none focus:ring-2 focus:ring-violet"
                    />
                    <button
                      onClick={searchStock}
                      disabled={!searchQuery.trim() || searchLoading}
                      className="px-4 py-2 bg-violet text-white text-sm font-medium rounded-[var(--radius-md)] hover:bg-violet/90 disabled:opacity-50 transition-colors whitespace-nowrap flex items-center gap-2"
                    >
                      {searchLoading && <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                      {searchLoading ? "Loading…" : "Search"}
                    </button>
                  </div>
                  <p className="text-dim text-[10px]">Professional photos from Unsplash · always reliable</p>
                </div>
              )}

              {/* Upload */}
              {tab === "upload" && (
                <div className="flex flex-col gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={handleFileChange}
                    className="text-sm text-dim file:mr-3 file:py-1.5 file:px-3 file:rounded-[var(--radius-md)] file:border-0 file:bg-surface file:text-dim file:text-xs file:cursor-pointer hover:file:bg-white/10 transition-colors"
                  />
                  <p className="text-dim text-[10px]">JPG, PNG, GIF or WebP · max 5 MB</p>
                </div>
              )}

              {/* Loading placeholder */}
              {isLoading && !previewSrc && (
                <motion.div
                  animate={{ opacity: [0.4, 0.8, 0.4] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                  className="w-full h-40 bg-surface border border-border rounded-[var(--radius-md)]"
                />
              )}

              {/* Error */}
              {error && (
                <p className="text-coral text-xs bg-coral/10 border border-coral/20 rounded-[var(--radius-md)] px-3 py-2">
                  {error}
                </p>
              )}

              {/* Preview */}
              <AnimatePresence>
                {previewSrc && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={spring}
                    className="relative"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewSrc}
                      alt="Post image preview"
                      className="w-full rounded-[var(--radius-md)] object-cover max-h-64 border border-border"
                    />
                    <div className="absolute top-2 right-2 flex gap-1">
                      {tab === "generate" && (
                        <button onClick={regenerateAi} className="bg-bg/80 hover:bg-bg text-dim hover:text-text text-xs px-2 py-1 rounded-full border border-border transition-all backdrop-blur-sm">
                          ↺ New variation
                        </button>
                      )}
                      {tab === "search" && (
                        <button onClick={searchStock} className="bg-bg/80 hover:bg-bg text-dim hover:text-text text-xs px-2 py-1 rounded-full border border-border transition-all backdrop-blur-sm">
                          ↺ Different photo
                        </button>
                      )}
                      <button onClick={removeImage} className="bg-bg/80 hover:bg-bg text-dim hover:text-coral text-xs px-2 py-1 rounded-full border border-border transition-all backdrop-blur-sm">
                        × Remove
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
