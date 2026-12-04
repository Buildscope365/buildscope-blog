import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../dist/", import.meta.url).pathname;
for (const section of ["learning-lab", "news"]) {
  assert.ok(!existsSync(join(root, section)), `Hidden ${section} pages must not be built`);
}
assert.doesNotMatch(readFileSync(join(root, "sitemap.xml"), "utf8"), /\/(?:learning-lab|news)(?:\/|<)/);

for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const path = join(entry.parentPath, entry.name);
  assert.doesNotMatch(readFileSync(path, "utf8"), /href=["'](?:https:\/\/buildscope-blog\.com)?\/(?:learning-lab|news)(?=[\/"'?#])/, path);
}
console.log("Hidden routes and their internal links are absent from the public build.");
