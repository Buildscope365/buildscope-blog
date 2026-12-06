import type { APIRoute, GetStaticPaths } from "astro";
import { archiveByMonth, getPublicNews } from "../../../data/news";
import { newsListItem } from "../../../data/news-list";

export const getStaticPaths: GetStaticPaths = async () =>
  [...archiveByMonth(await getPublicNews())].map(([month, articles]) => ({
    params: { month },
    props: { results: articles.map((item) => ({
      ...newsListItem(item),
      searchText: [item.data.title, item.data.summary, item.data.category, item.data.sourceName, item.data.release.originalTitle, item.data.release.project]
        .join(" ").normalize("NFKC").toLowerCase(),
    })) },
  }));

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props.results), { headers: { "Content-Type": "application/json; charset=utf-8" } });
