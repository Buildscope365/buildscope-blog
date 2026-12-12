import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { getPublicNews, newsPath } from "../data/news";
import { getReaders } from "../data/readers";

const site = "https://buildscope-blog.com";
const staticPaths = ["/", "/about/", "/ai-tools/", "/blog/", "/comics/", "/dictionary/", "/ebooks/", "/pocket-guides/", "/pro/", "/templates/", "/tools/", "/tools/retention/", "/visual-library/"];
const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

export const GET: APIRoute = async () => {
  const [posts, readers, comics, englishProducts, englishInsights, englishResources, news] = await Promise.all([
    getCollection("blog", ({ data }) => !data.draft),
    getReaders(),
    getCollection("comics", ({ data }) => !data.draft),
    getCollection("englishProducts", ({ data }) => data.status === "published"),
    getCollection("englishInsights", ({ data }) => !data.draft),
    getCollection("englishResources", ({ data }) => !data.draft),
    getPublicNews(),
  ]);
  const entries: { path: string; date?: Date }[] = [
    ...staticPaths.map((path) => ({ path })),
    ...(news.length ? [{ path: "/news/" }] : []),
    ...news.map(({ id, data }) => ({ path: newsPath(id), date: new Date(data.release.updatedAt ?? data.release.publishedAt) })),
    ...posts.map((post) => ({ path: `/blog/${post.id}/`, date: post.data.updatedDate ?? post.data.date })),
    ...readers.flatMap((reader) => [
      { path: `/read/${reader.slug}/` },
      ...(reader.websiteCoursePath ? [{ path: reader.websiteCoursePath }] : []),
    ]),
    ...comics.map((comic) => ({ path: `/comics/${comic.id}/`, date: comic.data.publishedDate })),
    ...["/en/", "/en/pocket-library/", "/en/ebooks/", "/en/insights/", "/en/resources/", "/en/about/"].map((path) => ({ path })),
    ...englishProducts.map((product) => ({ path: `/en/${product.data.kind === "ebook" ? "ebooks" : "pocket-library"}/${product.data.slug}/`, date: product.data.publicationDate })),
    ...englishInsights.map((item) => ({ path: `/en/insights/${item.id}/`, date: item.data.date })),
    ...englishResources.map((item) => ({ path: `/en/resources/${item.id}/`, date: item.data.date })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map(({ path, date }) => `<url><loc>${xml(new URL(path, site).toString())}</loc>${date ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>` : ""}</url>`).join("")}</urlset>`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
