import Link from "next/link";
import { getQuote } from "@/lib/repo";
import { money } from "@/lib/game.ts";
import { checkoutReturnView } from "@/lib/checkout-return.ts";

export const dynamic = "force-dynamic";

type Params = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CheckoutReturnPage({ searchParams }: Params) {
  const sp = await searchParams;
  // If a provider ever appends "?payment_id=…" to a URL that already has a
  // query, the quote id would carry that suffix; keep only the id itself.
  const quoteId = typeof sp.quote_id === "string" ? (sp.quote_id.split("?")[0] ?? null) : null;
  const quote = quoteId ? await getQuote(quoteId) : null;

  // The provider's redirect status is untrusted display input; see checkoutReturnView.
  const providerStatus = typeof sp.status === "string" ? sp.status : null;
  const { heading, copy } = checkoutReturnView(quote?.status ?? null, providerStatus);

  return (
    <div className="stack narrow" style={{ maxWidth: 640 }}>
      <h1 className="display display-section">{heading}</h1>
      <p className="muted">{copy}</p>
      {quote ? (
        <p className="small muted">
          {quote.domain} · {money(quote.nextPriceCents)} · quote status: <span className="mono">{quote.status}</span>
        </p>
      ) : null}
      <div className="row-split">
        {quote ? (
          <Link href={`/domain/${quote.domain}`} className="btn">
            Check {quote.domain}
          </Link>
        ) : (
          <Link href="/" className="btn">Back to the market</Link>
        )}
      </div>
    </div>
  );
}
