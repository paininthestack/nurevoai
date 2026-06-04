"use client";

import { motion } from "framer-motion";
import { type ButtonHTMLAttributes } from "react";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  recommended?: boolean;
}

export function Chip({ selected, recommended, children, className = "", ...props }: ChipProps) {
  return (
    <motion.button
      type="button"
      suppressHydrationWarning
      whileTap={{ scale: 0.94 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      aria-pressed={selected}
      className={[
        "relative inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full",
        "border transition-all duration-180 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        selected
          ? "bg-mint/15 border-mint text-mint"
          : "bg-surface border-border text-dim hover:text-text hover:border-white/20",
        className,
      ].join(" ")}
      {...(props as React.ComponentPropsWithoutRef<typeof motion.button>)}
    >
      {recommended && (
        <span className="absolute -top-1 -right-1 size-2 rounded-full bg-violet" aria-label="recommended" />
      )}
      {children}
    </motion.button>
  );
}
