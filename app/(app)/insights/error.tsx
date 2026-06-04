"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

export default function InsightsError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
      <p className="text-coral font-semibold">Couldn't load insights</p>
      <p className="text-dim text-sm">{error.message}</p>
      <Button variant="secondary" onClick={reset}>Retry</Button>
    </div>
  );
}
