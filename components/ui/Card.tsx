import { type HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "elevated";
}

export function Card({ variant = "default", className = "", children, ...props }: CardProps) {
  return (
    <div
      className={[
        "rounded-[var(--radius-lg)] border border-border",
        variant === "elevated"
          ? "bg-surface shadow-[0_8px_32px_rgba(0,0,0,0.4)]"
          : "bg-surface",
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={["px-5 pt-5 pb-3", className].join(" ")} {...props}>
      {children}
    </div>
  );
}

export function CardBody({ className = "", children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={["px-5 pb-5", className].join(" ")} {...props}>
      {children}
    </div>
  );
}
