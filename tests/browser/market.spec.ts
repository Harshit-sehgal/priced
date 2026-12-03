import { expect, test } from "@playwright/test";

test.describe("homepage and discovery", () => {
  test("market renders with premise, search and prices", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("internet worth");
    await expect(page.getByRole("search")).toBeVisible();
    // Demo market rows show domain, holder and price.
    await expect(page.getByRole("link", { name: /openai\.com/ }).first()).toBeVisible();
    // On narrow viewports the holder cell can be display:none; assert existence.
    await expect(page.locator(".cell-holder", { hasText: "latentspace" }).first()).toBeAttached();
  });

  test("search normalizes a pasted URL to the domain page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("search").getByLabel("Domain").fill("https://www.GitHub.com/explore?tab=trending");
    await page.getByRole("search").getByRole("button", { name: "Price it" }).click();
    await expect(page).toHaveURL(/\/domain\/github\.com$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("github.com");
  });

  test("ranking shows the highest price first and unclaimed names last", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Top three" })).toBeVisible();
    // The podium is laid out #2 · #1 · #3 by CSS, but the DOM keeps rank order,
    // so the prices read top to bottom must never go up.
    const prices = (await page.locator(".podium .pt .price, .ranks .rank-line .price").allTextContents())
      .map((t) => Math.round(Number(t.replace(/[$,]/g, "")) * 100));
    expect(prices.length).toBeGreaterThan(3);
    for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeLessThanOrEqual(prices[i - 1]);
    const unclaimed = page.getByRole("heading", { name: "Unclaimed" });
    if (await unclaimed.count()) {
      const lastRanked = page.locator(".ranks .rank-line").last();
      const [rankedBox, unclaimedBox] = await Promise.all([lastRanked.boundingBox(), unclaimed.boundingBox()]);
      expect(unclaimedBox!.y).toBeGreaterThan(rankedBox!.y);
      await expect(page.getByRole("link", { name: /^Claim .+ for \$5$/ }).first()).toBeVisible();
    }
  });

  test("View all opens the full ranking in the same order as the home page", async ({ page }) => {
    await page.goto("/");
    const homeDomains = await page.locator(".podium .pt .holds a, .ranks .rank-line .holds a").allTextContents();
    await page.getByRole("link", { name: "View all", exact: true }).click();
    await expect(page).toHaveURL(/\/ranking$/);
    await expect(page.getByRole("heading", { level: 1, name: "Full ranking" })).toBeVisible();
    const lines = page.locator(".ranks .rank-line");
    await expect(lines.first().locator(".num")).toHaveText(/1$/);
    const fullDomains = await lines.locator(".holds a").allTextContents();
    // The home page shows the head of the same list the ranking page shows in full.
    expect(fullDomains.slice(0, homeDomains.length)).toEqual(homeDomains);
    const prices = (await lines.locator(".price").allTextContents()).map((t) => Math.round(Number(t.replace(/[$,]/g, "")) * 100));
    for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeLessThanOrEqual(prices[i - 1]);
  });

  test("the full ranking refuses malformed and empty page numbers", async ({ page }) => {
    for (const q of ["?page=0", "?page=02", "?page=abc", "?page=999"]) {
      const res = await page.goto(`/ranking${q}`);
      expect(res?.status(), `/ranking${q}`).toBe(404);
    }
  });

  test("ranked tiles lead with the holder and offer the next price", async ({ page }) => {
    await page.goto("/");
    const top = page.locator(".podium .p1 .pt");
    await expect(top.locator(".holder")).toHaveText(/^@/);
    await expect(top.getByRole("link", { name: /^Take it for \$/ })).toBeVisible();
  });
});

test.describe("unclaimed domain experience", () => {
  test("unclaimed domain shows $5 first claim and disclaimer", async ({ page }) => {
    await page.goto("/domain/figma.com");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("figma.com");
    await expect(page.getByText("Nobody holds this tag yet.")).toBeVisible();
    await expect(page.getByText("Minimum first claim", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Your offer for figma.com")).toHaveValue("5.00");
    await expect(page.getByRole("button", { name: /^(Claim|Take) it for \$/ })).toBeVisible();
    await expect(page.getByText("You are not buying the domain")).toBeVisible();
  });

  test("invalid domain input is rejected by the server", async ({ page }) => {
    await page.goto("/domain/not a domain");
    await expect(page.getByText("That's not a domain we can price.")).toBeVisible();
    // A link back to the market keeps the visitor un-stuck.
    await expect(page.getByRole("link", { name: "Back to the market" })).toBeVisible();
  });
});

test.describe("claimed domain page", () => {
  test("shows holder, price, transparent math and history", async ({ page }) => {
    await page.goto("/domain/openai.com");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("openai.com");
    await expect(page.locator(".holder-chip", { hasText: "latentspace" })).toBeVisible();
    // money() formats whole dollars without decimals ($940, not $940.00).
    await expect(page.getByText("$940", { exact: true }).first()).toBeVisible();
    // Takeover math transparency (§11).
    await expect(page.getByText("1% of current")).toBeVisible();
    await expect(page.getByText("Minimum increase")).toBeVisible();
    await expect(page.getByLabel("Your offer for openai.com")).toHaveValue("949.40");
    await expect(page.getByRole("button", { name: /^(Claim|Take) it for \$/ })).toBeVisible();
    // History ledger exists (seeded demo history).
    await expect(page.getByText("Tag history")).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test("page is usable with animations disabled", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/domain/openai.com");
    await expect(page.getByRole("button", { name: /^(Claim|Take) it for \$/ })).toBeEnabled();
  });
});
