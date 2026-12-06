import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../dist/", import.meta.url).pathname;
assert.ok(!existsSync(join(root, "learning-lab")), "Hidden Learning Lab pages must not be built");
assert.doesNotMatch(readFileSync(join(root, "sitemap.xml"), "utf8"), /\/learning-lab(?:\/|<)/);

for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const path = join(entry.parentPath, entry.name);
  assert.doesNotMatch(readFileSync(path, "utf8"), /href=["'](?:https:\/\/buildscope-blog\.com)?\/learning-lab(?=[\/"'?#])/, path);
}
console.log("Hidden Learning Lab routes and their internal links are absent from the public build.");
