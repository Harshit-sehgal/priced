// The full ranking at /ranking pages through every held tag. These tests pin
// the three things a pager gets wrong: a row on two pages or on none, rank
// numbers that restart or skip across pages, and reserved tags that a plain
// database range would still count.
import assert from "node:assert/strict";
import test from "node:test";
import { listMarket, listMarketPage, resetMemoryMarket, seedDemoMarket } from "../../src/lib/repo.ts";

test.beforeEach(() => resetMemoryMarket());

function seed(count: number, priceOf: (i: number) => number = (i) => 500 + i * 100) {
  seedDemoMarket(Array.from({ length: count }, (_, i) => ({ domain: `rank-${i}.com`, holderHandle: `h${i}`, priceCents: priceOf(i) })));
}

test("pages cover every held tag once, in listMarket order", async () => {
  seed(25);
  const all = (await listMarket(100)).map((r) => r.domain);
  const seen: string[] = [];
  for (let page = 0; ; page++) {
    const { rows, hasMore } = await listMarketPage(page * 10, 10);
    seen.push(...rows.map((r) => r.domain));
    if (!hasMore) break;
    assert.ok(page < 5, "the pager must terminate");
  }
  assert.deepEqual(seen, all, "concatenated pages equal the full ranking");
  assert.equal(new Set(seen).size, 25, "no tag appears twice");
});

test("hasMore is false on an exactly full last page", async () => {
  seed(20);
  const second = await listMarketPage(10, 10);
  assert.equal(second.rows.length, 10);
  assert.equal(second.hasMore, false, "no empty third page is offered");
  const third = await listMarketPage(20, 10);
  assert.deepEqual(third, { rows: [], hasMore: false });
});

test("a reserved tag is hidden without shifting the ranks after it", async () => {
  seed(5);
  // fbi.gov is on the static blocklist; it ranks first by price but must not show.
  seedDemoMarket([{ domain: "fbi.gov", holderHandle: "someone", priceCents: 999_900 }]);
  const first = await listMarketPage(0, 2);
  const second = await listMarketPage(2, 2);
  const visible = [...first.rows, ...second.rows].map((r) => r.domain);
  assert.ok(!visible.includes("fbi.gov"), "reserved tag stays off the ranking");
  assert.deepEqual(visible, (await listMarket(4)).map((r) => r.domain), "page 2 continues exactly where page 1 ended");
});

test("equal prices and claim times keep one stable order", async () => {
  // Seeded in one tick, so price and claimed_at can tie; the domain breaks it.
  seed(12, () => 700);
  const a = (await listMarketPage(0, 12)).rows.map((r) => r.domain);
  const b = [...(await listMarketPage(0, 6)).rows, ...(await listMarketPage(6, 6)).rows].map((r) => r.domain);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 12);
});

test("an empty market returns an empty first page", async () => {
  assert.deepEqual(await listMarketPage(0, 100), { rows: [], hasMore: false });
});
