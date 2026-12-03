import { NextResponse } from "next/server";
import { createAuthClient, isAuthConfigured } from "@/lib/auth";
import { persistAnalyticsEvent } from "@/lib/analytics-server";
import { sanitizeInternalPath } from "@/lib/navigation";

// Google OAuth (PKCE) is the only sign-in method. There is deliberately no
// `token_hash` / verifyOtp branch: email links are disabled, and accepting an
// attacker-minted token_hash here would sign a victim into the attacker's
// account (login CSRF). PKCE binds `code` to the browser that started login.
//
// Errors are sent as fixed codes; /login maps them to its own copy and never
// renders query text (see src/lib/login-errors.ts).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const safeNext = sanitizeInternalPath(url.searchParams.get("next"));
  const failed = () =>
    NextResponse.redirect(new URL(`/login?error=auth_failed&next=${encodeURIComponent(safeNext)}`, url.origin));

  if (!isAuthConfigured) return NextResponse.redirect(new URL("/login", url.origin));
  if (!code) return failed();

  const client = await createAuthClient();
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) return failed();
  await persistAnalyticsEvent({ event: "login_completed", props: { provider: "oauth" } });
  return NextResponse.redirect(new URL(safeNext, url.origin));
}
