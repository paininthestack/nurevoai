"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function SignInButton() {
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    setLoading(true);
    await signIn("linkedin", { callbackUrl: "/compose" });
  }

  return (
    <Button size="lg" loading={loading} onClick={handleSignIn}>
      <LinkedInIcon />
      Continue with LinkedIn
    </Button>
  );
}

function LinkedInIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <rect width="18" height="18" rx="3" fill="currentColor" fillOpacity="0.2"/>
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
