"use client";

import { useState, useEffect, useCallback } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function SignInButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // When the OAuth popup completes it posts this message to the opener.
  // We refresh the page so the server-side session check runs and redirects to /compose.
  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data === "nurevo:auth:success") {
        router.refresh(); // landing page server component will now see a valid session → redirect
      }
    },
    [router],
  );

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleMessage]);

  async function handleSignIn() {
    setLoading(true);

    const w = 520;
    const h = 640;
    const left = Math.round(window.screenX + (window.outerWidth - w) / 2);
    const top = Math.round(window.screenY + (window.outerHeight - h) / 2);

    const popup = window.open(
      "/auth/sign-in-popup",
      "linkedin_auth",
      `width=${w},height=${h},left=${left},top=${top},scrollbars=yes,toolbar=no,menubar=no`,
    );

    if (!popup) {
      // Popup blocked — fall back to full-page redirect
      await signIn("linkedin", { callbackUrl: "/compose" });
      return;
    }

    // Poll until popup closes (catches user-cancelled case too)
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setLoading(false);
        router.refresh();
      }
    }, 500);
  }

  return (
    <Button size="lg" loading={loading} onClick={handleSignIn} suppressHydrationWarning>
      <LinkedInIcon />
      Continue with LinkedIn
    </Button>
  );
}

function LinkedInIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <rect width="18" height="18" rx="3" fill="currentColor" fillOpacity="0.2" />
      <path
        d="M5.25 7.5v5.25M5.25 5.625a.375.375 0 110 .75.375.375 0 010-.75zM8.25 12.75V9.75A1.5 1.5 0 0111.25 9v3.75M8.25 10.5h3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
