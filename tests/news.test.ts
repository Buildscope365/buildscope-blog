import assert from "node:assert/strict";
import test from "node:test";
import { canonicalSource, hkDay, isPublicNews, newsAssetNames, newsSchema, validateNewsRecords } from "../src/data/news-schema.ts";

const release = {
  verificationStatus: "Verified", qaStatus: "PASS", publicationStatus: "Published",
  authorizationRef: "Test-only approval reference", eventKey: "test-event", project: "Test project", region: "HK",
  sourcePublishedOn: "2026-07-20", originalTitle: "Test original",
  publishedAt: "2026-07-20T23:15:00Z",
  newsFacts: ["Fact"], engineeringImplications: ["Implication"], professionalInsight: "Insight",
  learningQuestions: ["First question?", "Second question?"], todaysAction: "Action",
};
const classroom = {
  status: "Published", url: "https://www.skool.com/buildscope-learning-lab-1916/classroom/test",
  verifiedAt: "2026-07-20T10:00:00Z", title: "Test lesson", contents: ["Test lesson description"],
};
const record = (overrides = {}) => ({
  id: "agent-test",
  data: newsSchema.parse({
    title: "Test summary title", summary: "Test summary", category: "工程技術", date: "2026-07-20",
    sourceName: "Test source", sourceUrl: "https://example.com/notice", draft: false, release, ...overrides,
  }),
});

test("Hong Kong edition date crosses midnight at 16:00 UTC", () => {
  assert.equal(hkDay("2026-07-20T15:59:59Z"), "2026-07-20");
  assert.equal(hkDay("2026-07-20T16:00:00Z"), "2026-07-21");
});

test("Astro YAML Date objects and plain YAML scalars produce the same release metadata", () => {
  const withDates = record({
    release: { ...release, sourcePublishedOn: new Date(release.sourcePublishedOn), publishedAt: new Date(release.publishedAt) },
  });
  assert.equal(withDates.data.release?.sourcePublishedOn, release.sourcePublishedOn);
  assert.equal(withDates.data.release?.publishedAt, "2026-07-20T23:15:00.000Z");
  assert.equal(isPublicNews(withDates), true);
});

test("release eligibility excludes drafts, partial QA, and unpublished legacy copy", () => {
  assert.equal(isPublicNews(record()), true);
  assert.throws(() => record({ release: { ...release, qaStatus: "HOLD" } }));
  assert.throws(() => validateNewsRecords([record({ draft: true })]), /eligible/);
  assert.throws(() => validateNewsRecords([record({ release: undefined })]), /approval|approved/);
  assert.deepEqual(validateNewsRecords([{ ...record({ release: undefined }), id: "legacy" }]), []);
  assert.throws(() => validateNewsRecords([record({ release: { ...release, sourcePublishedOn: "2026-07-01" } })]), /eligible/);
  assert.equal(isPublicNews(record({ release: { ...release, historical: true }, featured: true })), false);
  assert.equal(isPublicNews(record({ release: { ...release, historical: true } })), true);
});

test("article assets are limited to reviewed cover and pages 01–03", () => {
  const withPreview = record({ release: { ...release, classroom, previews: ["Cover", "Facts", "Concept"] } });
  assert.equal(isPublicNews(withPreview), true);
  if (!isPublicNews(withPreview)) throw new Error("Fixture should be eligible");
  assert.deepEqual(newsAssetNames(withPreview), ["agent-test/01.webp", "agent-test/02.webp", "agent-test/03.webp"]);
  assert.throws(() => record({ release: { ...release, previews: ["A", "B", "C"] } }));
  assert.throws(() => record({ release: { ...release, classroom, previews: ["A", "B", "C", "D"] } }));
  assert.throws(() => record({ release: { ...release, classroom: { ...classroom, url: "https://example.com/classroom/test" } } }));
  assert.throws(() => record({ sourceUrl: "http://example.com" }));
});

test("a single approved infographic page can be previewed before Classroom publication", () => {
  const cover = { alt: "Public page 02/09", type: "AI", rights: "Approved", width: 1080, height: 1350 };
  const preview = record({ release: { ...release, cover, publicPreviewPage: 2 } });
  assert.equal(preview.data.release?.publicPreviewPage, 2);
  assert.equal(preview.data.release?.classroom, undefined);
  if (!isPublicNews(preview)) throw new Error("Fixture should be eligible");
  assert.deepEqual(newsAssetNames(preview), ["agent-test/cover.webp"]);
  assert.throws(() => record({ release: { ...release, publicPreviewPage: 2 } }), /approved cover/);
  const secondPublicPreview = { alt: "Public page 02/09", width: 1080, height: 1350 };
  assert.throws(() => record({ release: { ...release, cover, secondPublicPreview } }), /verified nine-page lesson/);
});

test("nine-page PDF confirmation requires a published lesson with a specific verified URL", () => {
  const url = classroom.url + "?md=bb070a5910a24d38958d105f1c49153a&ref=news";
  const pdfClassroom = { ...classroom, url, ninePagePdfPublished: true };
  const withPdf = (overrides = {}) => record({ release: { ...release, classroom: { ...pdfClassroom, ...overrides } } });
  assert.equal(withPdf().data.release?.classroom?.url, url);
  assert.equal(withPdf().data.release?.classroom?.ninePagePdfPublished, true);
  assert.equal(withPdf({ ninePagePdfPublished: undefined }).data.release?.classroom?.ninePagePdfPublished, undefined);
  assert.throws(() => withPdf({ url: classroom.url }), /lesson-specific/);
  assert.throws(() => withPdf({ url: url + "&md=other" }), /lesson-specific/);
  assert.throws(() => withPdf({ status: "Draft" }));
});

test("duplicate canonical source and repeat event identities fail the build", () => {
  assert.equal(canonicalSource("https://www.example.com/notice/?utm_source=test#top"), "https://example.com/notice");
  const duplicateSource = { ...record({ sourceUrl: "https://www.example.com/notice/?utm_source=test#top" }), id: "agent-second" };
  assert.throws(() => validateNewsRecords([record(), duplicateSource]), /duplicate source/);
  const duplicateEvent = { ...record({ sourceUrl: "https://example.com/second" }), id: "agent-second" };
  assert.throws(() => validateNewsRecords([record(), duplicateEvent]), /duplicate event/);
  const separateFeature = record({
    sourceUrl: "https://example.com/second", title: "Second headline", featured: true,
    release: { ...release, eventKey: "second-event", originalTitle: "Another original", project: "Other project" },
  });
  assert.throws(() => validateNewsRecords([record({ featured: true }), { ...separateFeature, id: "agent-second" }]), /duplicate featured/);
});
