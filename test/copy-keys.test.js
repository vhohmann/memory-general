import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const html = fs.readFileSync(
  new URL("../static/index.html", import.meta.url),
  "utf8"
);
const js = fs.readFileSync(
  new URL("../static/app.js", import.meta.url),
  "utf8"
);
const used = [
  ...html.matchAll(/data-i18n(?:-placeholder|-aria)?="([^"]+)"/g),
].map((match) => match[1]);
const block = js.match(/const PHRASES = \[([\s\S]*?)\n\s*\];/);
const rowPattern =
  /\[\s*"([^"]+)"\s*,\s*"(?:\\.|[^"\\])*"\s*,\s*"(?:\\.|[^"\\])*",?\s*\]/g;
const defined = block
  ? [...block[1].matchAll(rowPattern)].map((match) => match[1])
  : [];

test("every visible label has both languages", () => {
  assert.ok(block, "PHRASES table not found");
  assert.ok(defined.length > 0, "PHRASES rows not found");
  const seen = new Set();
  const repeated = [];
  for (const key of defined) {
    if (seen.has(key)) repeated.push(key);
    seen.add(key);
  }
  assert.deepEqual(repeated, []);
  const missing = [...new Set(used)].filter((key) => !seen.has(key));
  assert.deepEqual(missing, []);
});
