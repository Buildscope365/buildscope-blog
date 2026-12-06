import type { APIRoute, GetStaticPaths } from "astro";
import { archiveByMonth, getPublicNews, newsPath } from "../../../data/news";

export const getStaticPaths: GetStaticPaths = async () =>
  [...archiveByMonth(await getPublicNews())].map(([month, articles]) => ({
    params: { month },
    props: { results: articles.map(({ id, data }) => ({
      href: newsPath(id),
      title: data.title,
      summary: data.summary,
      category: data.category,
      sourcePublishedOn: data.release.sourcePublishedOn,
      searchText: [data.title, data.summary, data.category, data.sourceName, data.release.originalTitle, data.release.project]
        .join(" ").normalize("NFKC").toLowerCase(),
    })) },
  }));

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props.results), { headers: { "Content-Type": "application/json; charset=utf-8" } });
