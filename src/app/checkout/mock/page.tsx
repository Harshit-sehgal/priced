import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MockCheckoutClient } from "./mock-checkout-client";

// See src/app/login/page.tsx: OpenNext 500s a prerendered page that the
// middleware forces dynamic at request time (cookie read). Demo checkout is
// never statically useful, so render it dynamically.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Demo checkout", robots: { index: false } };

export default function MockCheckoutPage() {
  // Same gate as /api/demo/sign: with a real provider or datastore configured
  // this page is a dead end that only confuses a buyer, so it does not exist.
  if (process.env.DODO_PAYMENTS_API_KEY || process.env.STRIPE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY) {
    notFound();
  }
  return <MockCheckoutClient />;
}
