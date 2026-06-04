// Pure function — no imports, no side effects.
// Word-level normalised Levenshtein distance, clamped to [0, 1].
// 0 = identical, 1 = completely rewritten.

function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function levenshtein(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  // Use two rows to keep memory O(n)
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array(n + 1).fill(0);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      curr[j] =
        a[i - 1] === b[j - 1]
          ? prev[j - 1]
          : 1 + Math.min(prev[j - 1], prev[j], curr[j - 1]);
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n];
}

/**
 * Returns a 0..1 float representing how much the user changed the AI draft.
 * 0 = shipped exactly what was generated.
 * 1 = every word was replaced.
 */
export function editDelta(draft: string, shipped: string): number {
  if (!draft && !shipped) return 0;
  if (!draft || !shipped) return 1;

  const a = tokenise(draft);
  const b = tokenise(shipped);

  if (a.length === 0 && b.length === 0) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;

  const dist = levenshtein(a, b);
  return Math.min(1, dist / maxLen);
}
