import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321";
const shots = process.env.EDITORIAL_SCREENSHOTS;
const slug = "2026-12-01-ura-nec-new-client-charter";
const title = "市建局都開始用 NEC，QS 仲可以只識做 VO？";
const chargingSlug = "2026-12-05-jardines-lookout-ev-fast-charging";
const chargingCourse = "https://www.skool.com/buildscope-learning-lab-1916/classroom/6711707a?md=bb070a5910a24d38958d105f1c49153a";
const route6Slug = "2026-12-06-route-6-ai-site-management";
const route6Course = "https://www.skool.com/buildscope-learning-lab-1916/classroom/6711707a?md=ee9eac1cc6a84612bf160a0de888854d";
const course = "https://www.skool.com/buildscope-learning-lab-1916/classroom/6711707a?md=82444e71edc94dbc8b22b61322fd5483";
const wsdSlug = "2026-12-07-wsd-e-application-approval-delay";
const wsdCourse = "https://www.skool.com/buildscope-learning-lab-1916/classroom/6711707a?md=c4c255a5c00d4b8d9f02c08e9e3ecccf";
const deepxSlug = "2026-12-18-hitachi-deepx-autonomous-construction";
const browser = await chromium.launch({ executablePath: process.env.NEWS_CHROMIUM || undefined });
if (shots) await mkdir(shots, { recursive: true });

async function checkSpotlight(edition) {
  const featured = edition.locator("article.featured[data-news-id]");
  assert.equal(await edition.locator("article[data-news-id]").count(), 1);
  assert.equal(await featured.count(), 1);
  const articleId = await featured.getAttribute("data-news-id");
  assert.equal(await featured.locator("h3 a").getAttribute("href"), `/news/${articleId}/`);
  if (articleId !== route6Slug) return articleId;
  const phrase = featured.locator("h3 .title-phrase");
  assert.equal(await phrase.textContent(), "工務工程");
  assert.equal(await phrase.evaluate(span => getComputedStyle(span).whiteSpace), "nowrap");
  return articleId;
}

async function checkCompactRow(row) {
  const cover = row.getByRole("img", { name: /專題圖解第 1 頁/ });
  await cover.scrollIntoViewIfNeeded();
  const layout = await cover.evaluate(async image => {
    await image.decode();
    const imageBox = image.getBoundingClientRect();
    const textBox = image.closest("li").querySelector(".row-copy").getBoundingClientRect();
    return {
      size: [image.naturalWidth, image.naturalHeight],
      ratio: imageBox.width / imageBox.height,
      fit: getComputedStyle(image).objectFit,
      background: getComputedStyle(image).backgroundColor,
      leftOfText: imageBox.right < textBox.left,
    };
  });
  assert.deepEqual(layout.size, [1229, 1536]);
  assert.ok(Math.abs(layout.ratio - 4 / 5) < 0.01);
  assert.equal(layout.fit, "contain");
  assert.equal(layout.background, "rgba(0, 0, 0, 0)");
  assert.equal(layout.leftOfText, true);
  assert.equal(await row.locator("time").getAttribute("datetime"), "2026-12-01");
  assert.match(await row.innerText(), /NEC及合約管理/);
  assert.match(await row.locator(".row-summary").innerText(), /市建局/);
  assert.equal(await row.getByRole("link", { name: "閱讀專題", exact: true }).getAttribute("href"), `/news/${slug}/`);
  assert.equal(await row.locator(".row-learning").isVisible(), true);
}

async function checkMaterialCards(article, lessonUrl, headline, lessonTitle) {
  const pages = article.getByRole("list", { name: "工程圖解頁面" });
  assert.equal(await pages.getByRole("listitem").count(), 9);
  assert.equal(await pages.getByText("會員專屬", { exact: true }).count(), 8);
  assert.equal(await pages.locator("img, a, button").count(), 0);
  const first = article.locator("[data-news-knowledge-cta][data-news-article-cta]");
  const second = first.locator("+ [data-news-material-followup]");
  assert.equal(await first.getByRole("link", { name: "閱讀完整9頁工程圖解" }).getAttribute("href"), lessonUrl);
  assert.equal(await second.getByRole("heading", { name: headline, exact: true }).count(), 1);
  assert.equal(await second.getByText(lessonTitle, { exact: true }).count(), 1);
  assert.equal(await second.getByRole("link", { name: "繼續學習完整專題" }).getAttribute("href"), lessonUrl);
  assert.equal(await article.locator("[data-sticky-learning] a").getAttribute("href"), lessonUrl);
}

async function checkNewsNavigation(page, name) {
  const nav = page.getByRole("navigation", { name: name === "mobile" ? "手機導覽" : "主要導覽" });
  if (name === "mobile") await page.getByRole("button", { name: "開啟選單" }).click();
  const news = nav.getByRole("link", { name: "每日工程新聞", exact: true });
  const pages = await nav.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href")));
  assert.deepEqual(pages, ["/", "/news/", "/visual-library/", "/pocket-guides/", "/comics/", "/blog/", "/tools/", "/about/"]);
  const articlePath = `/news/${slug}/`;
  assert.equal(new URL(page.url()).pathname, articlePath);
  assert.equal(await news.getAttribute("aria-current"), "location");

  await page.evaluate(() => {
    document.addEventListener("click", event => {
      if (event.target instanceof Element && event.target.closest("a[data-news-nav]")) event.preventDefault();
    });
  });
  const track = () => page.evaluate(() => window.dataLayer?.filter(row => row[1] === "news_nav_click") ?? []);
  await page.evaluate(() => window.BuildScopeAnalytics.setConsent("denied"));
  await news.click();
  assert.equal((await track()).length, 0);
  await page.evaluate(() => window.BuildScopeAnalytics.setConsent("granted"));

  // Two quick clicks on a child exercise delegation and the GA4 duplicate guard.
  await news.locator("span").evaluate(span => {
    span.click();
    span.click();
  });
  await page.waitForFunction(() => window.dataLayer?.some(row => row[1] === "news_nav_click"));
  const events = await track();
  assert.equal(events.length, 1);
  assert.equal(events[0][2].placement, `${name}_nav`);
  assert.equal(events[0][2].destination_url, new URL("/news/", base).href);

  await page.goto(base + "/");
  if (name === "mobile") await page.getByRole("button", { name: "開啟選單" }).click();
  assert.equal(await news.getAttribute("aria-current"), null);
  if (name === "desktop") await news.press("Enter");
  else await news.click();
  await page.waitForURL(base + "/news/");
  if (name === "mobile") await page.getByRole("button", { name: "開啟選單" }).click();
  assert.equal(await news.getAttribute("aria-current"), "page");
  await page.goto(base + "/en/");
  assert.equal(await page.locator("a[data-news-nav]").count(), 0);
}

try {
  for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport });
    await context.route("https://www.googletagmanager.com/**", route => route.fulfill({ contentType: "application/javascript", body: "" }));
    const page = await context.newPage();
    const browserErrors = [];
    page.on("pageerror", error => browserErrors.push(error.message));
    const capture = async (target, key) => {
      if (shots) await target.screenshot({ path: `${shots}/after-${key}-${name}.png`, animations: "disabled" });
    };
    await page.goto(base);
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    const homeEdition = page.locator('[data-news-edition][data-news-placement="home"]');
    const homeSpotlight = await checkSpotlight(homeEdition);
    assert.equal(await page.getByRole("link", { name: "瀏覽所有工程新聞" }).getAttribute("href"), "/news/");
    const feature = page.locator(".home-news article.featured");
    assert.match(await feature.innerText(), /今日工程焦點|精選工程專題/);
    const image = feature.getByRole("img");
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(img => img.decode());
    const ratio = await image.evaluate(img => [img.naturalWidth, img.naturalHeight, img.clientWidth / img.clientHeight]);
    assert.ok(Math.abs(ratio[2] - ratio[0] / ratio[1]) < 0.015, "The complete image keeps its source aspect ratio");
    const staticHeader = await page.addStyleTag({ content: ".site-header { position: static !important; }" });
    await capture(page.locator(".home-news"), "home");
    await staticHeader.evaluate(element => element.remove());

    await page.goto(base + "/news/");
    await page.getByRole("heading", { name: "過往工程新聞", exact: true }).waitFor();
    const hubEdition = page.locator('[data-news-edition][data-news-placement="hub"]');
    assert.equal(await checkSpotlight(hubEdition), homeSpotlight);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.getByText("選擇月份", { exact: true }).click();
    const december = page.getByRole("link", { name: /^2026-12（\d+ 則）$/ });
    await december.click();
    await page.waitForURL(base + "/news/archive/2026-12/");
    await page.getByRole("heading", { name: "過往工程新聞", exact: true }).waitFor();
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://buildscope-blog.com/news/archive/2026-12/");
    assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"), "noindex, follow");
    const archive = page.getByRole("list", { name: "2026-12 工程新聞" });
    await checkCompactRow(archive.getByRole("listitem").filter({ hasText: title }));
    assert.equal(await archive.locator(`a[href="/news/${route6Slug}/"]`).count() > 0, true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await capture(page.locator(".archive"), "archive");
    await page.locator(".month-select summary").click();
    assert.equal(await december.getAttribute("aria-current"), "true");
    await page.getByRole("link", { name: /返回每日工程新聞/ }).click();

    const form = page.getByRole("search");
    await form.getByLabel("分類").selectOption("NEC及合約管理");
    await form.getByLabel("關鍵字").fill("KC-017");
    await form.getByRole("button", { name: "搜尋", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "共 1 則" }).waitFor();
    const searchResults = page.getByRole("list", { name: "新聞搜尋結果" });
    await checkCompactRow(searchResults.getByRole("listitem"));
    await capture(searchResults, "search-result");
    const hubHeader = await page.addStyleTag({ content: ".site-header { position: static !important; }" });
    await capture(page.locator("main"), "hub");
    await hubHeader.evaluate(element => element.remove());
    await searchResults.getByRole("link", { name: title }).click();
    const article = page.locator("[data-news-page=article]");
    const sticky = page.locator("[data-sticky-learning]");
    const summary = page.getByRole("heading", { name: "30秒掌握新聞重點" });
    await summary.waitFor();
    assert.equal(await sticky.isVisible(), false);
    const articleHeader = await page.addStyleTag({ content: ".site-header { position: static !important; }" });
    await capture(article, "article");
    await articleHeader.evaluate(element => element.remove());

    const goToProgress = fraction => article.evaluate((element, value) => {
      const bounds = element.getBoundingClientRect();
      scrollTo(0, scrollY + bounds.top + (bounds.height - innerHeight) * value);
    }, fraction);
    await goToProgress(0.35);
    await sticky.waitFor({ state: "hidden" });
    await goToProgress(0.46);
    if (name === "mobile") {
      await sticky.waitFor({ state: "visible" });
      await capture(page, "sticky");
      await page.getByRole("button", { name: "Cookie 設定" }).click();
      await sticky.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "接受分析 Cookie" }).click();
      await sticky.waitFor({ state: "visible" });
      await page.evaluate(() => document.addEventListener("click", event => {
        if (event.target instanceof Element && event.target.closest("[data-sticky-learning] a")) event.preventDefault();
      }));
      await sticky.getByRole("link").click();
      await page.waitForFunction(() => window.dataLayer?.some(row => row[1] === "news_classroom_click" && row[2]?.cta_location === "news_article_sticky"));
      const cookie = await page.getByRole("button", { name: "Cookie 設定" }).boundingBox();
      const bar = await sticky.boundingBox();
      assert.ok(bar.y + bar.height < cookie.y);
      await page.locator("[data-news-article-cta]").scrollIntoViewIfNeeded();
      await sticky.waitFor({ state: "hidden" });
      await goToProgress(0.46);
      await sticky.waitFor({ state: "visible" });
      await sticky.getByRole("button", { name: "關閉延伸學習提示" }).click();
      await sticky.waitFor({ state: "hidden" });
      await page.reload();
      await goToProgress(0.46);
      await sticky.waitFor({ state: "hidden" });
    } else {
      await sticky.waitFor({ state: "hidden" });
    }

    const check = page.getByRole("region", { name: /Knowledge Check/ });
    const details = check.locator("details");
    assert.equal(await details.count(), 2);
    await details.first().locator("summary").focus();
    await details.first().locator("summary").press("Enter");
    await details.nth(1).locator("summary").click();
    assert.match(await details.first().innerText(), /CE 通知另有程序/);
    assert.match(await details.nth(1).innerText(), /2026 年 8 月批出/);
    assert.equal(await check.locator("a").count(), 0);
    const followup = check.locator("+ [data-news-knowledge-cta]");
    const followupLink = followup.getByRole("link", { name: "閱讀完整9頁工程圖解" });
    await checkMaterialCards(article, course, "想深入掌握 NEC 合約管理？", "2026.12.02｜市建局正式加入 NEC 協作合約行列");
    const references = page.getByRole("region", { name: "專業參考來源" });
    const reference = references.getByRole("link", { name: "NEC101 Early Warning 專業參考" });
    assert.match(await reference.getAttribute("href"), /^https:\/\/www\.neccontract\.com\/.+\.pdf/);
    assert.equal(await references.getByRole("link", { name: "市建局原文" }).count(), 1);
    assert.equal(await references.locator("+ .back-news").count(), 1);
    await capture(check, "knowledge");
    const showcase = page.getByRole("region", { name: "教材展示" });
    assert.match(await showcase.innerText(), /Programme 同工序介面/);
    assert.equal(await showcase.locator("[data-news-article-cta]").count(), 0);
    await capture(showcase, "showcase");

    if (name === "desktop") {
      await page.getByRole("button", { name: "Cookie 設定" }).click();
      await page.getByRole("button", { name: "接受分析 Cookie" }).click();
    }
    await page.evaluate(() => document.addEventListener("click", event => {
      if (event.target instanceof Element && event.target.closest("[data-news-article-cta] a, [data-news-knowledge-cta] a, [data-news-material-followup] a, .professional-references a")) event.preventDefault();
    }));
    await followupLink.click();
    await page.waitForFunction(() => window.dataLayer?.some(row => row[1] === "news_classroom_click" && row[2]?.cta_location === "news_after_knowledge_check"));
    await reference.click();
    await page.waitForFunction(() => window.dataLayer?.some(row => row[1] === "news_source_click" && row[2]?.cta_location === "news_professional_references"));
    await article.locator("[data-news-material-followup] a").click();
    await page.waitForFunction(() => window.dataLayer?.some(row => row[1] === "news_classroom_click" && row[2]?.cta_location === "news_material_followup"));
    const lastPageEvent = await page.evaluate(() => [...window.dataLayer].filter(row => row[1] === "news_classroom_click" && row[2]?.cta_location === "news_material_followup").length);
    assert.equal(lastPageEvent, 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const path of [`/images/news/${slug}/04.webp`, `/images/news/${slug}/complete.pdf`, "/news/northern-metropolis-procurement/"]) {
      assert.equal((await page.request.get(base + path)).status(), 404);
    }
    await checkNewsNavigation(page, name);

    await page.goto(`${base}/news/${route6Slug}/`);
    const route6 = page.locator("[data-news-page=article]");
    const route6Check = route6.getByRole("region", { name: /Knowledge Check/ });
    assert.equal(await route6Check.locator("details").count(), 3);
    for (const question of await route6Check.locator("summary").all()) await question.press("Enter");
    assert.equal(await route6Check.locator("details[open]").count(), 3);
    assert.equal(await route6Check.locator("a").count(), 0);
    assert.equal(await route6Check.locator("+ [data-news-knowledge-cta] a").getAttribute("href"), route6Course);
    await checkMaterialCards(route6, route6Course, "想識評估 AI 檢測嘅成效同回本期？", "2026.12.06｜六號幹線全面開通");
    assert.equal(await route6.locator("img").count(), 1);
    assert.equal(await route6.locator("img").evaluate(async img => { await img.decode(); return img.naturalWidth; }), 1122);
    assert.equal(await route6.getByRole("region", { name: "專業參考來源" }).getByRole("link").count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const asset of ["02.webp", "04.webp", "complete.pdf"]) {
      assert.equal((await page.request.get(`${base}/images/news/${route6Slug}/${asset}`)).status(), 404);
    }
    await page.goto(`${base}/news/${wsdSlug}/`);
    const wsd = page.locator("[data-news-page=article]");
    await checkMaterialCards(wsd, wsdCourse, "審批延誤點留證同評估 EOT？", "2026.12.07｜政府電子申請系統停咗，工程 Approval Delay 點處理？");
    assert.equal(await wsd.locator("img").count(), 1);
    for (const asset of ["02.webp", "09.webp", "complete.pdf"]) {
      assert.equal((await page.request.get(`${base}/images/news/${wsdSlug}/${asset}`)).status(), 404);
    }

    await page.goto(`${base}/news/${chargingSlug}/`);
    const charging = page.locator("[data-news-page=article]");
    const cover = charging.locator("#news-cover");
    const indicators = cover.getByRole("list", { name: "工程圖解頁面" });
    assert.equal(await cover.getByRole("heading", { name: "工程圖解｜公開預覽" }).count(), 1);
    assert.equal(await cover.getByText("01/09", { exact: true }).count(), 1);
    assert.equal(await indicators.getByRole("listitem").count(), 9);
    assert.match(await indicators.locator('[aria-current="page"]').textContent(), /01.*公開預覽/s);
    assert.equal(await indicators.getByText("會員專屬", { exact: true }).count(), 8);
    assert.equal(await indicators.locator("img, a, button").count(), 0);
    assert.equal(await charging.locator("img").count(), 1);
    const checkCharging = charging.getByRole("region", { name: /Knowledge Check/ });
    assert.equal(await checkCharging.locator("details").count(), 3);
    assert.equal(await checkCharging.locator("a").count(), 0);
    const chargingCTA = checkCharging.locator("+ [data-news-knowledge-cta]");
    assert.equal(await chargingCTA.getByRole("heading", { name: "完整9頁工程圖解" }).count(), 1);
    assert.match(await chargingCTA.innerText(), /READ · LEARN · APPLY/);
    assert.equal(await chargingCTA.getByRole("link", { name: "閱讀完整9頁工程圖解" }).getAttribute("href"), chargingCourse);
    const chargingFollowup = chargingCTA.locator("+ [data-news-material-followup]");
    assert.equal(await chargingFollowup.getByRole("heading", { name: "充電站供電、造價同回本期點計？" }).count(), 1);
    assert.match(await chargingFollowup.innerText(), /2026\.12\.05｜香港工程及新能源基建/);
    const continueLink = chargingFollowup.getByRole("link", { name: "繼續學習完整專題" });
    assert.equal(await continueLink.getAttribute("href"), chargingCourse);
    assert.equal(await continueLink.getAttribute("data-cta-location"), "news_material_followup");
    assert.equal(await charging.locator(`a[href="${chargingCourse}"]`).count(), 3);
    assert.equal(await charging.locator("[data-news-article-cta]").count(), 1);
    assert.equal(await chargingCTA.getAttribute("data-news-article-cta"), "true");
    await goToProgress(0.35);
    await sticky.waitFor({ state: "hidden" });
    await goToProgress(0.46);
    if (name === "mobile") {
      await sticky.waitFor({ state: "visible" });
      assert.equal(await sticky.getByRole("link", { name: "繼續學習完整專題" }).getAttribute("href"), chargingCourse);
      await chargingCTA.scrollIntoViewIfNeeded();
      await sticky.waitFor({ state: "hidden" });
      await goToProgress(0.46);
      await sticky.waitFor({ state: "visible" });
      await sticky.getByRole("button", { name: "關閉延伸學習提示" }).click();
      await sticky.waitFor({ state: "hidden" });
      await page.reload();
      await goToProgress(0.46);
    }
    await sticky.waitFor({ state: "hidden" });
    assert.equal(await charging.getByRole("region", { name: "專業參考來源" }).getByRole("link").count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const asset of ["02.webp", "09.webp", "complete.pdf"]) {
      assert.equal((await page.request.get(`${base}/images/news/${chargingSlug}/${asset}`)).status(), 404);
    }
    await capture(cover, "learning-preview");
    await capture(chargingCTA, "learning-preview-cta");
    await capture(chargingFollowup, "learning-material-followup");

    await page.goto(`${base}/news/${deepxSlug}/`);
    const deepx = page.locator("[data-news-page=article]");
    const deepxPreview = deepx.locator("#news-cover");
    const deepxPages = deepxPreview.getByRole("list", { name: "工程圖解頁面" });
    assert.equal(await deepxPreview.getByRole("heading", { name: "工程圖解｜公開預覽" }).count(), 1);
    assert.equal(await deepxPreview.getByText("02/09", { exact: true }).count(), 1);
    assert.equal(await deepxPages.getByRole("listitem").count(), 9);
    assert.match(await deepxPages.locator('[aria-current="page"]').textContent(), /02.*公開預覽/s);
    assert.equal(await deepxPages.getByText("暫未公開", { exact: true }).count(), 8);
    assert.equal(await deepxPages.locator("img, a, button").count(), 0);
    assert.equal(await deepx.locator("img").count(), 1);
    await deepxPreview.getByRole("img").evaluate((img) => img.decode());
    const deepxCheck = deepx.getByRole("region", { name: /Knowledge Check/ });
    assert.equal(await deepxCheck.locator("details").count(), 3);
    assert.equal(await deepxCheck.locator("+ [data-news-knowledge-cta] a").getAttribute("href"), "https://www.skool.com/buildscope-learning-lab-1916");
    assert.equal(await deepx.locator("a[data-destination-type=learning_lab]").count(), 1);
    assert.equal(await deepx.locator("[data-news-material-followup], [data-sticky-learning], a[data-destination-type=classroom]").count(), 0);
    assert.equal(await deepx.getByRole("region", { name: "教材展示" }).count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const asset of ["01.webp", "03.webp", "09.webp", "complete.pdf"]) {
      assert.equal((await page.request.get(`${base}/images/news/${deepxSlug}/${asset}`)).status(), 404);
    }
    await capture(deepxPreview, "deepx-public-preview");

    assert.deepEqual(browserErrors, []);
    await context.close();
    console.log(`Editorial v1.1 ${name} PASS`);
  }
} finally {
  await browser.close();
}
