"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { signOut } from "next-auth/react";

const NAV_ITEMS = [
  {
    href: "/compose",
    label: "Compose",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M14.5 2.5a2.121 2.121 0 013 3L6 17H3v-3L14.5 2.5z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    href: "/library",
    label: "Library",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <rect x="3" y="4" width="14" height="2" rx="1" fill="currentColor"/>
        <rect x="3" y="9" width="14" height="2" rx="1" fill="currentColor"/>
        <rect x="3" y="14" width="9" height="2" rx="1" fill="currentColor"/>
      </svg>
    ),
  },
  {
    href: "/insights",
    label: "Insights",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M3 14l4-4 3 3 4-5 3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M3 17h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      </svg>
    ),
  },
] as const;

interface NavProps {
  userName?: string | null;
  userImage?: string | null;
}

export function Nav({ userName, userImage }: NavProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop sidebar */}
      <nav
        className="hidden md:flex flex-col w-56 min-h-screen bg-surface border-r border-border px-3 py-5 fixed left-0 top-0"
        aria-label="Main navigation"
      >
        <Link href="/compose" className="flex items-center gap-2 px-2 mb-8">
          <Image src="/logo.svg" alt="" width={28} height={28} />
          <span className="font-bold text-text text-lg tracking-tight">Nurevo <span className="text-violet text-base">AI</span></span>
        </Link>

        <div className="flex flex-col gap-1 flex-1">
          {NAV_ITEMS.map(({ href, label, icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={[
                  "flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-md)] text-sm font-medium transition-colors",
                  active ? "bg-mint/10 text-mint" : "text-dim hover:text-text hover:bg-white/5",
                ].join(" ")}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute left-0 w-0.5 h-5 bg-mint rounded-full"
                    transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  />
                )}
                {icon}
                {label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-2 pt-4 border-t border-border">
          {userImage ? (
            <Image src={userImage} alt={userName ?? "User"} width={28} height={28} className="rounded-full" />
          ) : (
            <span className="size-7 rounded-full bg-violet/20 flex items-center justify-center text-violet text-xs font-bold">
              {userName?.[0]?.toUpperCase() ?? "U"}
            </span>
          )}
          <span className="text-dim text-xs truncate flex-1">{userName}</span>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="text-dim hover:text-text transition-colors text-xs"
            aria-label="Sign out"
          >
            Out
          </button>
        </div>
      </nav>

      {/* Mobile bottom bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex bg-surface border-t border-border"
        aria-label="Main navigation"
      >
        {NAV_ITEMS.map(({ href, label, icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={[
                "flex-1 flex flex-col items-center gap-1 py-3 text-[10px] font-medium transition-colors",
                active ? "text-mint" : "text-dim",
              ].join(" ")}
              aria-current={active ? "page" : undefined}
            >
              {icon}
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
