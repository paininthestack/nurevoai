"use client";

import { motion } from "framer-motion";
import { type ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-mint text-bg font-semibold hover:brightness-110 focus-visible:ring-mint",
  secondary:
    "bg-surface border border-border text-text hover:bg-white/5 focus-visible:ring-violet",
  ghost: "bg-transparent text-dim hover:text-text hover:bg-white/5 focus-visible:ring-white/20",
  danger: "bg-coral/10 text-coral border border-coral/30 hover:bg-coral/20 focus-visible:ring-coral",
};

const sizes: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm rounded-[var(--radius-sm)]",
  md: "px-4 py-2.5 text-sm rounded-[var(--radius-md)]",
  lg: "px-6 py-3 text-base rounded-[var(--radius-lg)]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", loading, disabled, children, className = "", ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        suppressHydrationWarning
        whileTap={{ scale: 0.97 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className={[
          "inline-flex items-center justify-center gap-2 font-medium",
          "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "disabled:opacity-40 disabled:pointer-events-none",
          variants[variant],
          sizes[size],
          className,
        ].join(" ")}
        disabled={disabled || loading}
        {...(props as React.ComponentPropsWithoutRef<typeof motion.button>)}
      >
        {loading && (
          <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
        )}
        {children}
      </motion.button>
    );
  }
);

Button.displayName = "Button";
