"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
      <p className="text-coral text-lg font-semibold">Something went wrong</p>
      <p className="text-dim text-sm max-w-sm">{error.message}</p>
      <Button variant="secondary" onClick={reset}>Try again</Button>
    </div>
  );
}
