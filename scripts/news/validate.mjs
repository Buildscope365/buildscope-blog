import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { canonicalSource, newsSchema, validateNewsRecords } from "../../src/data/news-schema.ts";

const directory = "src/content/news";
const files = (await readdir(directory, { recursive: true })).filter((name) => /\.mdx?$/.test(name));
const records = [];
const agentSources = new Map();
const errors = [];

for (const file of files) {
  try {
    const content = await readFile(path.join(directory, file), "utf8");
    const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!frontmatter) throw new Error("Missing frontmatter");
    const raw = parse(frontmatter[1]);
    const data = newsSchema.parse(raw);
    const id = file.replace(/\.mdx?$/, "");
    records.push({ id, data });
    if (!id.startsWith("agent-")) continue;

    if (!data.sourceName || !data.sourceUrl || typeof raw.draft !== "boolean") {
      throw new Error("Agent entries require a source and explicit draft status");
    }

    const source = canonicalSource(data.sourceUrl);
    const previous = agentSources.get(source);
    if (previous) throw new Error(`Duplicate agent source with ${previous}`);
    agentSources.set(source, file);

    if (data.draft) {
      for (const heading of ["發生咩事", "同工程人有咩關係", "工程白話文觀點", "今日小行動", "原文來源"]) {
        if (!content.slice(frontmatter[0].length).includes(heading)) throw new Error(`Missing section: ${heading}`);
      }
    } else if (process.env.NEWS_PUBLICATION_ENABLED !== "true") {
      throw new Error("Agent publication gate closed");
    }
  } catch (error) {
    errors.push(`${file}: ${error.message}`);
  }
}

try {
  const released = validateNewsRecords(records);
  console.log(`News validation: ${released.length} eligible public entries / ${records.length} records`);
} catch (error) {
  errors.push(error.message);
}
for (const error of errors) console.error(error);
if (errors.length) process.exitCode = 1;
