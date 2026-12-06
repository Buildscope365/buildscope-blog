import { readdir, stat } from "node:fs/promises";
import { getCollection } from "astro:content";
import { hkDay, newsAssetNames, validateNewsRecords, type PublicNews } from "./news-schema";

export { hkDay };
export const newsPath = (id: string) => `/news/${id}/`;
export const newsAsset = (id: string, file: string) => `/images/news/${id}/${file}`;

export function newsDate(value: string | Date, includeTime = false) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

let collection: Promise<PublicNews[]> | undefined;

export function getPublicNews() {
  if (import.meta.env.DEV) return loadNews();
  collection ??= loadNews();
  return collection;
}

async function loadNews() {
  const published = validateNewsRecords(await getCollection("news"));
  const expected = new Set(published.flatMap(newsAssetNames));
  // Astro bundles route modules during generation. Resolve public assets from the project root.
  const path = "public/images/news";
  const assets = await readdir(path, { recursive: true, withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  for (const entry of assets) {
    if (entry.isDirectory()) continue;
    const name = `${entry.parentPath}/${entry.name}`.slice(path.length + 1);
    if (!entry.isFile() || !expected.delete(name) || !(await stat(`${path}/${name}`)).size) {
      throw new Error(`Unapproved or empty public news asset: ${name}`);
    }
  }
  if (expected.size) throw new Error(`Missing approved public news assets: ${[...expected].join(", ")}`);
  return published.sort((a, b) => Date.parse(b.data.release.publishedAt) - Date.parse(a.data.release.publishedAt) || a.id.localeCompare(b.id));
}

export function newsEdition(items: PublicNews[], today = hkDay()) {
  const todays = items.filter(({ data }) => !data.release.historical && hkDay(data.release.publishedAt) === today);
  const featured = todays.find(({ data }) => data.featured);
  const lastUpdate = items.reduce<string | undefined>((latest, { data }) => {
    const update = data.release.updatedAt ?? data.release.publishedAt;
    return !latest || Date.parse(update) > Date.parse(latest) ? update : latest;
  }, undefined);
  const candidates = [...todays, ...items.filter((item) => !todays.includes(item))];
  return {
    featured,
    latest: candidates.filter((item) => item !== featured).slice(0, featured ? 4 : 5),
    lastUpdate,
    today,
  };
}

export function archiveByMonth(items: PublicNews[]) {
  const months = new Map<string, PublicNews[]>();
  for (const item of items) {
    const month = item.data.release.sourcePublishedOn.slice(0, 7);
    const group = months.get(month) ?? [];
    group.push(item);
    months.set(month, group);
  }
  return new Map([...months].sort(([a], [b]) => b.localeCompare(a)));
}

export function archiveMonthCounts(months: Map<string, PublicNews[]>) {
  return new Map([...months].map(([month, items]) => [month, items.length]));
}
