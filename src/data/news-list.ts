import { newsAsset, newsPath } from "./news";
import type { PublicNews } from "./news-schema";

export function newsListItem({ id, data }: PublicNews) {
  const { cover, classroom, sourcePublishedOn } = data.release;
  return {
    href: newsPath(id),
    title: data.title,
    summary: data.summary,
    category: data.category,
    sourcePublishedOn,
    cover: cover && {
      src: newsAsset(id, "cover.webp"),
      alt: cover.alt,
      width: cover.width,
      height: cover.height,
      illustrative: cover.type === "AI",
    },
    hasVerifiedLearning: Boolean(classroom),
  };
}

export type NewsListItem = ReturnType<typeof newsListItem>;
