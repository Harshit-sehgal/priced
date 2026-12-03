// /login error copy. The page receives `?error=<code>` from /auth/callback and
// must never render the query value itself: a link could otherwise put any
// sentence on our login page. Unknown codes get the generic message.
const MESSAGES: Record<string, string> = {
  auth_failed: "Sign-in didn't complete. Please try again.",
};

const GENERIC = "Something went wrong signing in. Please try again.";

export function loginErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return Object.hasOwn(MESSAGES, code) ? MESSAGES[code]! : GENERIC;
}
