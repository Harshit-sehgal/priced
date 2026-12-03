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
        <div className="rule-sum" aria-label={`${money(currentCents)} plus ${money(increase)} equals ${money(nextCents)}`}>
          {/* Each operator shares a row with its amount, so a line never ends on
              "+" or "=", and on a phone the rows stack into a receipt. */}
          <span className="rule-row">
            <span className="rule-op" aria-hidden="true"></span>
            <span className="rule-chip"><b>{money(currentCents)}</b><small>price now</small></span>
          </span>
          <span className="rule-row">
            <span className="rule-op" aria-hidden="true">+</span>
            <span className="rule-chip"><b>{money(increase)}</b><small>increase</small></span>
          </span>
          <span className="rule-row">
            <span className="rule-op" aria-hidden="true">=</span>
            <span className="rule-chip result"><b>{money(nextCents)}</b><small>to take it</small></span>
          </span>
        </div>
      </div>
    </section>
  );
}
