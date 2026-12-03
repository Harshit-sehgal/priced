"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { track } from "@/lib/analytics";
import { loginErrorMessage } from "@/lib/login-errors";

function LoginInner() {
  const params = useSearchParams();
  const next = params.get("next") || "/";
  // Fixed copy per code; the raw query value is never rendered.
  const urlError = loginErrorMessage(params.get("error"));
  const [busy, setBusy] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [error, setError] = useState<string | null>(urlError);

  useEffect(() => {
    fetch("/api/auth/mode")
      .then((r) => r.json())
      .then((d) => setDemoMode(Boolean(d.demo)))
      .catch(() => {});
  }, []);

  async function loginWithProvider(provider: "google") {
    setBusy(true);
    setError(null);
    track("login_started", { provider });
    try {
      const { createAuthBrowserClient } = await import("@/lib/auth-browser");
      const client = await createAuthBrowserClient();
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) {
        setError(error.message);
        setBusy(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="stack narrow" style={{ maxWidth: 480 }}>
      <h1 className="display display-section">Hold on. Prices move fast.</h1>
      <p className="muted" style={{ margin: 0 }}>
        Log in to take tags. Browsing stays free and anonymous.
      </p>

      <div className="card stack">
        {demoMode ? (
          <div className="notice">
            <strong>Demo mode:</strong> auth isn&apos;t configured here. You&apos;ll browse as the
            demo buyer and checkout is simulated. Configure Supabase Auth for real logins.
          </div>
        ) : null}

        <button className="btn btn-primary btn-block" disabled={busy} onClick={() => loginWithProvider("google")}>
          Continue with Google
        </button>
        {error ? <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
      </div>
    </div>
  );
}

export function LoginClient() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
