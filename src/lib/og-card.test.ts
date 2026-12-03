import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Every file that Satori/resvg renders at request time on the Worker.
const RENDERED = [
  "src/lib/og-card.tsx",
  "src/app/opengraph-image.tsx",
  "src/app/domain/[domain]/opengraph-image.tsx",
  "src/app/success/[saleId]/opengraph-image.tsx",
  "src/app/apple-icon.tsx",
];

function codeOnly(source: string): string {
  // Drop block and line comments, so the warning that names boxShadow does not count.
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

test("share cards and icons use no shadow or blur (Worker CPU limit, error 1102)", () => {
  for (const file of RENDERED) {
    const code = codeOnly(readFileSync(file, "utf8"));
    assert.doesNotMatch(code, /boxShadow|textShadow|filter\s*:/, `${file} uses a shadow or filter; resvg blurs it in software and the Worker exceeds its CPU limit`);
  }
});
