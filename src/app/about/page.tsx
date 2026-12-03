import Link from "next/link";

// See src/app/login/page.tsx: the proxy reads cookies on every matched route,
// and OpenNext 500s a prerendered page that goes dynamic at request time.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "How it works",
  description:
    "How BidMore works: pay the price on a domain's tag, your handle goes on it and into the ranking until someone pays more. Not the actual domain.",
};

const SECTIONS = [
  { id: "how-it-works", label: "How it works" },
  { id: "ranking", label: "The ranking" },
  { id: "price", label: "The price" },
  { id: "what-you-get", label: "What you get" },
  { id: "after-you-pay", label: "After you pay" },
  { id: "refunds", label: "Refunds" },
  { id: "misconceptions", label: "Misconceptions" },
] as const;

const MISCONCEPTIONS: { myth: string; truth: React.ReactNode }[] = [
  {
    myth: "“BidMore is an auction.”",
    truth: (
      <>No. Nobody bids against you and nobody waits for a winner. Every tag shows one price. Pay it and your handle goes on the tag at once. Someone else can take it later only by paying the new, higher price.</>
    ),
  },
  {
    myth: "“I now own the domain.”",
    truth: (
      <>No. You get your handle on this website&apos;s tag for that domain. You get no domain registration, no website, no DNS, no trademark and no part of the company.</>
    ),
  },
  {
    myth: "“The real company knows about this or approves it.”",
    truth: <>No. BidMore has no connection to the companies whose domains appear here, and holding a tag does not let you speak for them.</>,
  },
  {
    myth: "“It is an investment. I can sell my tag later.”",
    truth: <>No. There is no resale, no token, no crypto and no NFT. You cannot sell or transfer a tag, and it has no value outside this website.</>,
  },
  {
    myth: "“When someone takes my tag, I get my money back or a share.”",
    truth: <>No. The previous holder receives nothing. Your payment bought the time your name was on the tag.</>,
  },
  {
    myth: "“My tag is safe for a while after I pay.”",
    truth: <>No. There is no protection period. Anyone can take the tag the moment it is yours by paying the new minimum.</>,
  },
  {
    myth: "“My quote reserves the tag for 5 minutes.”",
    truth: <>No. A quote fixes your price for 5 minutes, but anyone can still take the tag in that time. If they do, your payment is refunded automatically.</>,
  },
  {
    myth: "“If someone beats me to it while I pay, I lose my money.”",
    truth: <>No. If the tag changes hands before your payment completes, your payment is refunded automatically.</>,
  },
  {
    myth: "“I can change my handle later.”",
    truth: <>No. Your handle is permanent, because it is written into the history of every tag you take.</>,
  },
  {
    myth: "“The ranking shows what the internet is really worth.”",
    truth: <>No. It shows what people paid on this website. It is a game, not a valuation of any company or domain.</>,
  },
];

export default function AboutPage() {
  return (
    <article className="stack-lg narrow" style={{ maxWidth: 760 }}>
      <section className="stack">
        <h1 className="display display-hero">It&apos;s a price tag. Here is how it works.</h1>
        <p className="hero-sub">
          Every domain has a price tag on BidMore. Pay the price and this website shows your handle on
          that tag, and you enter the ranking. Your name stays there until somebody pays more.{" "}
          <strong>Not the actual domain.</strong> Just the tag.
        </p>
        <nav aria-label="On this page" className="tag-meta toc">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`}>{s.label}</a>
          ))}
        </nav>
      </section>

      <section className="stack" id="how-it-works" aria-labelledby="h-how">
        <h2 id="h-how" className="display display-section">How it works</h2>
        <ol className="howto">
          <li>
            <strong>Find a tag.</strong>
            <span>Search any domain, or pick one from the ranking. Unclaimed tags start at <span className="money">$5</span>.</span>
          </li>
          <li>
            <strong>See who holds it.</strong>
            <span>The tag page shows the current holder, the price they paid, and the minimum to take it.</span>
          </li>
          <li>
            <strong>Choose your offer.</strong>
            <span>Pay the minimum or more. The page shows your rank and your tag before you pay.</span>
          </li>
          <li>
            <strong>Confirm and pay.</strong>
            <span>Confirm you are 18 or older and pay at checkout, where any sales tax or GST for your country is added. Your quote is valid for 5 minutes.</span>
          </li>
          <li>
            <strong>Your name goes on the tag.</strong>
            <span>It stays there, and in the ranking, until somebody pays more and takes it.</span>
          </li>
        </ol>
      </section>

      <section className="stack" id="ranking" aria-labelledby="h-ranking">
        <h2 id="h-ranking" className="display display-section">How the ranking works</h2>
        <ul className="rules">
          <li><strong>Highest price first.</strong> The person who paid the most for a tag is at the top of the homepage.</li>
          <li><strong>Equal prices:</strong> the tag that was first claimed earlier ranks higher.</li>
          <li><strong>Unclaimed tags come last.</strong> Nobody has paid for them, so they have no place in the ranking yet.</li>
        </ul>
        <p className="small muted" style={{ margin: 0 }}>
          Your rank changes when other people pay more for other tags, even if nobody takes yours.
        </p>
      </section>

      <section className="stack" id="price" aria-labelledby="h-price">
        <h2 id="h-price" className="display display-section">The price only goes one way</h2>
        <p style={{ margin: 0 }}>
          The minimum to take a tag is its current price plus the greater of <span className="money">$5</span> or
          1% of that price. So a <span className="money">$5</span> tag needs <span className="money">$10</span>,
          then <span className="money">$15</span>. A <span className="money">$4,280</span> tag needs{" "}
          <span className="money">$4,322.80</span>.
        </p>
        <p className="small muted" style={{ margin: 0 }}>
          The server calculates the minimum, and the tag page shows the calculation. You can offer
          more than the minimum; your offer becomes the new price, so the next person has to pay
          more. Nobody gets a discount.
        </p>
      </section>

      <section className="stack" id="what-you-get" aria-labelledby="h-get">
        <h2 id="h-get" className="display display-section">What you are actually buying</h2>
        <div className="get-grid">
          <div className="card stack">
            <h3 className="get-h">You get</h3>
            <ul className="plain">
              <li>Your handle on the tag, for as long as you hold it</li>
              <li>A place in the public ranking</li>
              <li>A permanent line in the tag&apos;s history</li>
              <li>A public profile with one link of your choice</li>
              <li>A receipt and share card to post</li>
              <li>View counts for the tags you hold</li>
            </ul>
          </div>
          <div className="card card-in stack">
            <h3 className="get-h">You do not get</h3>
            <ul className="plain">
              <li>The domain, the website or DNS control</li>
              <li>The trademark, the company or any equity</li>
              <li>Any affiliation with whoever runs the domain</li>
              <li>Any right to speak for them</li>
              <li>Any payout when someone takes your tag</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="stack" id="after-you-pay" aria-labelledby="h-after">
        <h2 id="h-after" className="display display-section">What to expect after you pay</h2>
        <ul className="rules">
          <li><strong>Right away:</strong> a receipt page with your tag and buttons to share it.</li>
          <li><strong>On the tag page:</strong> your handle, your price and &ldquo;You hold this tag&rdquo;.</li>
          <li><strong>On your profile:</strong> the tags you hold and every takeover you made.</li>
          <li><strong>At any moment:</strong> somebody can pay more and take it. You then see their name on the tag and yours in its history.</li>
          <li><strong>To get it back:</strong> pay the new minimum, like anyone else.</li>
        </ul>
      </section>

      <section className="stack" aria-labelledby="h-payout">
        <h2 id="h-payout" className="display display-section">Nobody gets paid out</h2>
        <p style={{ margin: 0 }}>
          When your tag is taken, you receive <strong>nothing</strong>: not your money back, not a cut
          of the new price, not a share of anything. BidMore is not an investment, a resale market or a
          way to make money. Spend what the joke is worth to you, and not more.
        </p>
      </section>

      <section className="stack" id="refunds" aria-labelledby="h-refunds">
        <h2 id="h-refunds" className="display display-section">When you get your money back</h2>
        <p style={{ margin: 0 }}>
          Automatically, when the takeover did not happen. For example: somebody took the tag while
          your payment was going through, your 5-minute quote expired before you paid, or the amount
          did not match your offer. You do not have to ask.
        </p>
        <p className="small muted" style={{ margin: 0 }}>
          A takeover that did happen is not refunded because somebody later took the tag from you.
          See the <Link href="/refunds">refund policy</Link> for every case.
        </p>
      </section>

      <section className="stack" id="misconceptions" aria-labelledby="h-myths">
        <h2 id="h-myths" className="display display-section">Common misconceptions</h2>
        <dl className="myths">
          {MISCONCEPTIONS.map((m) => (
            <div key={m.myth}>
              <dt>{m.myth}</dt>
              <dd>{m.truth}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="stack" aria-labelledby="h-limits">
        <h2 id="h-limits" className="display display-section">Some tags are off limits</h2>
        <p style={{ margin: 0 }}>
          A blocklist keeps tags that could be used to impersonate someone dangerous, such as banks,
          wallets and government sites, off the list. Handles that pretend to be staff or BidMore are
          refused. If a tag or a handle misleads people, <Link href="/terms">tell us</Link> and it
          comes down. You must be 18 or older to pay.
        </p>
      </section>

      <section className="notice">
        <strong>Right now this is a beta.</strong> It runs on free infrastructure with test
        payments while the money path is being proven end to end. Before a single real rupee or
        dollar changes hands, the legal documents get a professional review and the operating
        entity, address, jurisdiction and grievance contact get confirmed. For support, email{" "}
        <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>. Until then,
        treat everything here as a public beta that happens to have a test checkout.
      </section>
    </article>
  );
}
