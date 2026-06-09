"use client";

import { useEffect } from "react";
import { signIn } from "next-auth/react";

// Minimal page opened inside the OAuth popup.
// It immediately triggers the LinkedIn sign-in flow (with proper CSRF handling),
// then closes itself when the callback lands on /compose.
export default function SignInPopupPage() {
  useEffect(() => {
    signIn("linkedin", { callbackUrl: "/compose" });
  }, []);

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <p className="text-dim text-sm">Connecting to LinkedIn…</p>
    </div>
  );
}
