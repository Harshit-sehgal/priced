"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { money, quoteFor } from "@/lib/game.ts";
import { NowTile } from "@/components/NowTile";
import { parseAmountCents, quoteErrorMessage, rankForOffer, userFacingError } from "@/lib/offer.ts";

type Props = {
  domain: string;
  kind: "claim" | "takeover";
  /** Server-computed minimum offer for this market version. */
  minimumCents: number;
  holderHandle: string | null;
  priceCents: number;
  /** Prices of every other ranked tag in the loaded window, any order. Null when the ranking could not be read. */
  otherPricesCents: number[] | null;
  /** True when the window hit its limit, so lower ranks are not known exactly. */
  windowFull: boolean;
};

function nextAfter(cents: number): number {
  return quoteFor({ domain: "", holder: "next", priceCents: cents, version: 0, history: [] }).nextPriceCents;
}

const CHIPS: { label: string; addCents: number }[] = [
  { label: "Minimum", addCents: 0 },
  { label: "+$25", addCents: 2_500 },
  { label: "+$100", addCents: 10_000 },
];
const DASH = "—";

export function OfferBox(props: Props) {
  const { domain, kind, minimumCents } = props;
  const router = useRouter();
  const [state, setState] = useState<"idle" | "quoting" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState((minimumCents / 100).toFixed(2));
  // A fat-fingered "5000" for "50.00" must not go straight to checkout.
  const [confirmedCents, setConfirmedCents] = useState<number | null>(null);
  const errorId = `offer-error-${domain}`;
  const inputId = `offer-${domain}`;

  const parsed = parseAmountCents(amount);
  const valid = parsed != null && parsed >= minimumCents;
  // Live feedback while typing; the submit handler still re-checks everything.
  const liveProblem = amount.trim() === ""
    ? null
    : parsed == null
      ? "Enter an amount like 12 or 12.50."
      : parsed < minimumCents
        ? `That's below the minimum of ${money(minimumCents)}.`
        : null;
  // An invalid amount shows no price at all, so the button and the preview
  // never claim an amount the input does not hold.
  const shownCents = valid ? parsed : null;
  const verb = kind === "claim" ? "Claim" : "Take";
  const rankLabel = shownCents != null && props.otherPricesCents ? rankForOffer(shownCents, props.otherPricesCents, props.windowFull) : null;

  function setOffer(next: string) {
    setAmount(next);
    setConfirmedCents(null);
    if (state === "error") {
      setState("idle");
      setError(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const amountCents = parseAmountCents(amount);
    if (amountCents == null) {
      setState("error");
      setError("Enter an amount like 12 or 12.50.");
      return;
    }
    if (amountCents < minimumCents) {
      setState("error");
      setError(`Your offer must be at least ${money(minimumCents)}.`);
      return;
    }
    if (amountCents >= Math.max(minimumCents * 10, 100_00) && confirmedCents !== amountCents) {
      setConfirmedCents(amountCents);
      setState("error");
      setError(`That's ${money(amountCents)}, ${Math.floor(amountCents / minimumCents)}× the minimum. Click again to confirm.`);
      return;
    }
    setState("quoting");
    setError(null);
    try {
      // Server creates the authoritative quote (price + version pinned there).
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain, amountCents }),
      });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/domain/${domain}`)}`);
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
        const code = body.code;
        if (code === "NO_HANDLE" || code === "PROFILE_REQUIRED") {
          router.push(`/welcome?next=${encodeURIComponent(`/domain/${domain}`)}`);
          return;
        }
        // These codes arrive with different statuses (SUSPENDED is 403,
        // INELIGIBLE 422, ALREADY_HOLDER 409), so key off the code, not the status.
        if (code === "SUSPENDED") throw new Error("Your account is suspended and cannot take tags.");
        if (code === "ALREADY_HOLDER") throw new Error("You already hold this tag.");
        if (code === "INELIGIBLE") throw new Error("This domain cannot be claimed.");
        if (code === "OFFER_TOO_LOW") throw new Error(`Your offer must be at least ${money(minimumCents)}.`);
        throw new Error(quoteErrorMessage(res.status));
      }
      const { quoteId } = (await res.json()) as { quoteId: string };
      router.push(`/takeover/${quoteId}`);
    } catch (e) {
      setState("error");
      setError(userFacingError(e, "Something went wrong. Try again."));
    }
  }

  const buttonLabel =
    state === "quoting"
      ? "Preparing your offer…"
      : confirmedCents != null && confirmedCents === parsed
        ? `Yes, offer ${money(confirmedCents)}`
        : shownCents != null
          ? `${verb} it for ${money(shownCents)}`
          : `${verb} it`;

  return (
    <div className="stack-md">
      <div className="now-after">
        <NowTile
          domain={domain}
          holderHandle={props.holderHandle}
          priceCents={props.priceCents}
          minimumClaimCents={minimumCents}
        />
        <span className="arrow" aria-hidden="true">→</span>
        <div className="na-tile after">
          <span className="lab">After you pay</span>
          <span className="holder">You</span>
          <span className="holds">hold {domain}</span>
          <span className="price">{shownCents != null ? money(shownCents) : DASH}</span>
          {rankLabel ? <span className="rank">{rankLabel}</span> : null}
        </div>
        <p className="sr-only" aria-live="polite">
          {shownCents != null ? `Offer ${money(shownCents)}${rankLabel ? `, puts you at ${rankLabel}` : ""}.` : ""}
        </p>
      </div>

      <form className="offer" onSubmit={submit} noValidate>
        <label className="offer-label" htmlFor={inputId}>Your offer</label>
        <div className="offer-input">
          <span aria-hidden="true">$</span>
          <input
            id={inputId}
            inputMode="decimal"
            type="text"
            autoComplete="off"
            value={amount}
            onChange={(event) => setOffer(event.target.value)}
            aria-invalid={(state === "error" && confirmedCents == null) || liveProblem != null || undefined}
            aria-describedby={error || liveProblem ? errorId : `${inputId}-hint`}
            aria-label={`Your offer for ${domain}`}
            placeholder={(minimumCents / 100).toFixed(2)}
            disabled={state === "quoting"}
          />
        </div>
        <div className="offer-chips">
          {CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              className="btn"
              aria-label={`Set offer to ${money(minimumCents + chip.addCents)}`}
              onClick={() => setOffer(((minimumCents + chip.addCents) / 100).toFixed(2))}
              disabled={state === "quoting"}
            >
              {chip.label}
            </button>
          ))}
        </div>
        {error || liveProblem ? (
          <p id={errorId} className="field-error" role="alert" style={{ margin: 0 }}>{error ?? liveProblem}</p>
        ) : (
          <p id={`${inputId}-hint`} className="offer-hint">
            Minimum {money(minimumCents)}. Offer more to make the next takeover cost more.
          </p>
        )}
        <ul className="offer-out">
          <li><span>Next person will need</span><b>{shownCents != null ? money(nextAfter(shownCents)) : DASH}</b></li>
        </ul>
        <button className="btn btn-take btn-block" type="submit" disabled={state === "quoting" || shownCents == null}>
          {buttonLabel}
        </button>
        <p className="offer-note">
          Next you confirm you are 18 or older and pay at checkout, where any sales tax or GST for your country is added. Your quote is valid for 5 minutes.
          If someone else gets the tag before your payment completes, you are refunded automatically.
        </p>
      </form>
    </div>
  );
}
