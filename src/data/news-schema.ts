import { z } from "astro/zod";

export const newsCategories = [
  "香港基建", "政策及法例", "NEC及合約管理", "QS及成本管理", "AI及建築科技",
  "工程技術", "安全及質量", "新能源及可持續基建", "人力及生產力", "國際工程",
] as const;

export const resourceLinks = {
  "ura-nec-classroom": {
    title: "市建局 NEC 專題｜BuildScope Learning Lab 會員課堂（需登入）",
    href: "https://www.skool.com/buildscope-learning-lab-1916/classroom/6711707a?md=82444e71edc94dbc8b22b61322fd5483",
  },
  "nec-forecast": { title: "NEC4 ECC Option C Forecast 工具", href: "/tools/nec-option-c-forecast/" },
  "sop-payment": { title: "SOP 付款期限計算機", href: "/tools/sop-payment-calculator/" },
  "ai-investment": { title: "Construction AI Investment Assessment Calculator", href: "/tools/construction-ai-investment-assessment/" },
  "visual-library": { title: "工程白話文圖解庫", href: "/visual-library/" },
  "pocket-guides": { title: "BuildScope Pocket Guides", href: "/pocket-guides/" },
} as const;

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
// Astro's Markdown YAML parser can convert bare ISO scalars to Date objects.
const day = z.preprocess(
  (value) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : value,
  z.iso.date(),
);
const timestamp = z.preprocess(
  (value) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : value,
  z.iso.datetime({ offset: true }),
);
const https = z.url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}, "Use an HTTPS URL without credentials");

export const learningLabUrl = "https://www.skool.com/buildscope-learning-lab-1916";

const classroom = z.object({
  status: z.literal("Published"),
  url: https.refine((value) => {
    const url = new URL(value);
    return url.origin === "https://www.skool.com" &&
      /^\/buildscope-learning-lab-1916\/classroom\/[a-z0-9-]+\/?$/.test(url.pathname);
  }, "Use a verified BuildScope Learning Lab Classroom URL"),
  verifiedAt: timestamp,
  title: text,
  contents: z.array(text).min(1),
  // Set only after checking that the published lesson contains the complete nine-page PDF.
  ninePagePdfPublished: z.literal(true).optional(),
}).strict().refine(({ url, ninePagePdfPublished }) => {
  if (!ninePagePdfPublished) return true;
  const lessonIds = new URL(url).searchParams.getAll("md");
  return lessonIds.length === 1 && /^[a-f0-9]{32}$/.test(lessonIds[0]);
}, "A published nine-page PDF requires a verified lesson-specific URL");

const release = z.object({
  verificationStatus: z.literal("Verified"),
  qaStatus: z.literal("PASS"),
  publicationStatus: z.literal("Published"),
  authorizationRef: text,
  eventKey: slug,
  project: text,
  region: z.enum(["HK", "International"]),
  sourcePublishedOn: day,
  originalTitle: text,
  eventOn: day.optional(),
  historical: z.boolean().default(false),
  publishedAt: timestamp,
  updatedAt: timestamp.optional(),
  newsFacts: z.array(text).min(1),
  engineeringImplications: z.array(text).min(1),
  professionalInsight: text,
  learningQuestions: z.array(text).min(2).max(3),
  keyPoints: z.array(text).min(2).max(4).optional(),
  knowledgeCheck: z.array(z.object({
    question: text,
    answer: text,
    sourceUrl: https,
    sourceLabel: text,
  }).strict()).min(1).max(3).optional(),
  knowledgeCheckCtaTitle: text.optional(),
  learningFocus: z.array(text).min(1).max(4).optional(),
  todaysAction: text,
  teachingAssumptions: text.optional(),
  seoTitle: text.optional(),
  seoDescription: text.optional(),
  cover: z.object({
    alt: text,
    type: z.enum(["BuildScope", "Licensed", "AI"]),
    rights: text,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }).strict().optional(),
  standalonePublicPreview: z.literal(true).optional(),
  publicPreviewPage: z.number().int().min(1).max(9).optional(),
  secondPublicPreview: z.object({
    alt: text,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }).strict().optional(),
  previews: z.tuple([text, text, text]).optional(),
  classroom: classroom.optional(),
  relatedResources: z.array(z.enum(Object.keys(resourceLinks) as [keyof typeof resourceLinks, ...(keyof typeof resourceLinks)[]])).max(4).optional(),
}).strict().refine((value) => !value.previews || value.classroom, "Preview pages require a verified published lesson")
  .refine((value) => !value.standalonePublicPreview || Boolean(
    value.cover && !value.previews && value.knowledgeCheck && value.classroom
  ), "A standalone public preview requires a cover, a knowledge check and a verified lesson")
  .refine((value) => value.publicPreviewPage === undefined || Boolean(value.cover && !value.previews && value.classroom?.ninePagePdfPublished),
    "A selected public preview page requires a cover and a verified nine-page lesson")
  .refine((value) => !value.secondPublicPreview || Boolean(
    value.cover && !value.previews && value.classroom?.ninePagePdfPublished && (value.publicPreviewPage ?? 1) === 1
  ), "A second approved preview requires page 1 and a verified nine-page lesson")
  .refine((value) => !value.updatedAt || Date.parse(value.updatedAt) >= Date.parse(value.publishedAt), "Update precedes publication")
  .refine((value) => !value.classroom || Date.parse(value.classroom.verifiedAt) <= Date.parse(value.updatedAt ?? value.publishedAt), "Classroom verification follows the release");

export const newsSchema = z.object({
  title: text,
  summary: text,
  date: z.coerce.date(),
  category: text,
  sourceName: text.optional(),
  sourceUrl: z.union([https, z.literal("")]).optional(),
  coverImage: z.string().optional(), // Legacy CMS input. Public news uses approved, build-checked assets.
  featured: z.boolean().default(false),
  draft: z.boolean().default(true),
  release: release.optional(),
});

export type NewsData = z.infer<typeof newsSchema>;
type ReleasedNews = NewsData & {
  release: z.infer<typeof release>;
  sourceName: string;
  sourceUrl: string;
  category: typeof newsCategories[number];
};
export type NewsRecord = { id: string; data: NewsData };
export type PublicNews = { id: string; data: ReleasedNews };

export const hkDay = (value: string | Date = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Hong_Kong", dateStyle: "short" })
    .format(typeof value === "string" ? new Date(value) : value);

export function isPublicNews(item: NewsRecord): item is PublicNews {
  const { data } = item;
  return !data.draft && Boolean(data.release && data.sourceName && data.sourceUrl &&
    slug.safeParse(item.id).success && newsCategories.some((category) => category === data.category) &&
    data.date.toISOString().slice(0, 10) === data.release.sourcePublishedOn &&
    data.release.sourcePublishedOn <= hkDay(data.release.publishedAt) &&
    (data.release.historical ? !data.featured :
      Date.parse(hkDay(data.release.publishedAt)) - Date.parse(data.release.sourcePublishedOn) <= 3 * 86_400_000) &&
    (!data.release.eventOn || data.release.eventOn <= hkDay(data.release.updatedAt ?? data.release.publishedAt)) &&
    Date.parse(data.release.updatedAt ?? data.release.publishedAt) <= Date.now());
}

export function newsAssetNames(item: PublicNews): string[] {
  return [
    ...(item.data.release.cover ? ["cover.webp"] : []),
    ...(item.data.release.secondPublicPreview ? ["02.webp"] : []),
    ...(item.data.release.previews ? ["01.webp", "02.webp", "03.webp"] : []),
  ].map((file) => `${item.id}/${file}`);
}

export function canonicalSource(value: string) {
  const url = new URL(value);
  url.hash = "";
  url.hostname = url.hostname.replace(/^www\./, "");
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_|^(fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.toString();
}

function normalizedText(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function validateNewsRecords(records: NewsRecord[]): PublicNews[] {
  const published = records.filter(isPublicNews);
  const keys = new Map<string, string>();

  for (const item of records) {
    if (!isPublicNews(item)) {
      if (item.data.release) throw new Error(`${item.id}: release metadata requires an eligible published entry`);
      // Legacy unpublished records have no release metadata and remain excluded.
      if (item.id.startsWith("agent-") && !item.data.draft) {
        throw new Error(`${item.id}: missing approved release metadata`);
      }
      continue;
    }
    const { data } = item;
    const { release } = data;
    const identities = [
      `id:${item.id}`,
      `source:${canonicalSource(data.sourceUrl)}`,
      `event:${release.eventKey}`,
      `original:${normalizedText(release.originalTitle)}`,
      `headline:${normalizedText(data.title)}`,
      `project/date:${normalizedText(release.project)}:${release.sourcePublishedOn}`,
    ];
    if (data.featured) identities.push(`featured:${hkDay(release.publishedAt)}`);

    for (const identity of identities) {
      const match = keys.get(identity);
      if (match) throw new Error(`${item.id}: duplicate ${identity.split(":")[0]} with ${match}`);
      keys.set(identity, item.id);
    }
  }

  return published;
}
