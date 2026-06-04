"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <html lang="en">
      <body style={{ background: "#0B0B0F", color: "#F4F4F7", fontFamily: "system-ui", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", flexDirection: "column", gap: "16px", textAlign: "center", padding: "24px" }}>
        <p style={{ color: "#F0795E", fontSize: "1.125rem", fontWeight: 600 }}>Nurevo AI encountered an error</p>
        <p style={{ color: "#A0A0AD", fontSize: "0.875rem", maxWidth: "400px" }}>{error.message}</p>
        <button onClick={reset} style={{ background: "#16161F", border: "1px solid rgba(255,255,255,0.08)", color: "#F4F4F7", padding: "8px 20px", borderRadius: "10px", cursor: "pointer", fontSize: "0.875rem" }}>
          Reload
        </button>
      </body>
    </html>
  );
}
