import { money } from "@/lib/game.ts";

/**
 * Why the minimum is what it is. The increase is the bigger of two amounts:
 * a fixed floor and 1% of the current price. Both are shown side by side; the
 * one that applies is raised and labelled, the other stays pressed in. Below,
 * the sum shows the arithmetic. At exactly $500, both amounts are equal.
 */
export function PriceRule({
  currentCents,
  floorCents,
  percentCents,
  nextCents,
}: {
  currentCents: number;
  floorCents: number;
  percentCents: number;
  nextCents: number;
}) {
  const increase = nextCents - currentCents;
  const tie = floorCents === percentCents;
  const floorApplies = !tie && floorCents > percentCents;
  const percentApplies = !tie && percentCents > floorCents;
  // A bill lines its amounts up on the decimal point, so if any line has cents,
  // every line shows cents ($4,280.00 over $42.80); whole amounts stay whole.
  const showCents = [currentCents, increase, nextCents].some((c) => c % 100 !== 0);
  const amount = (cents: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: showCents ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(cents / 100);

  return (
    <section className="panel" aria-labelledby="price-rule">
      <div className="panel-header">
        <h2 id="price-rule" className="eyebrow" style={{ margin: 0 }}>Why {money(nextCents)}</h2>
      </div>
      <div className="panel-body stack">
        <p className="muted" style={{ margin: 0 }}>
          The increase is $5 or 1% of the current price, whichever is bigger.
        </p>
        <div className="rule-duel">
          <div className={`rule-side${floorApplies || tie ? " applies" : ""}`}>
            <span className="rule-tag">{floorApplies ? "Applies · " : ""}Minimum increase</span>
            <span className="rule-v">{money(floorCents)}</span>
            <span className="rule-note">always at least this</span>
          </div>
          <span className="rule-vs" aria-hidden="true">vs</span>
          <div className={`rule-side${percentApplies || tie ? " applies" : ""}`}>
            <span className="rule-tag">{percentApplies ? "Applies · " : ""}1% of current</span>
            <span className="rule-v">{money(percentCents)}</span>
            <span className="rule-note">grows with the price</span>
          </div>
        </div>
        {tie ? <p className="small muted" style={{ margin: 0 }}>At this price both amounts are the same.</p> : null}
        {/* The sum, written as a bill: one amount per line, right-aligned on the
            decimal point, total set apart at the bottom. */}
        <dl className="bill" aria-label={`${money(currentCents)} plus ${money(increase)} equals ${money(nextCents)}`}>
          <div className="bill-line">
            <dt><span className="bill-op" aria-hidden="true"></span>Price now</dt>
            <dd>{amount(currentCents)}</dd>
          </div>
          <div className="bill-line">
            <dt><span className="bill-op" aria-hidden="true">+</span>Increase</dt>
            <dd>{amount(increase)}</dd>
          </div>
          <div className="bill-line bill-total">
            <dt><span className="bill-op" aria-hidden="true">=</span>To take it</dt>
            <dd>{amount(nextCents)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
