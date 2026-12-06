import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321";
const screenshots = process.env.NEWS_SCREENSHOTS;
const fixture = process.env.NEWS_TEST_FIXTURE === "1";
const browser = await chromium.launch({ executablePath: process.env.NEWS_CHROMIUM || undefined });
if (screenshots) await mkdir(screenshots, { recursive: true });

try {
  for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport });
    await context.route("https://www.googletagmanager.com/**", (route) => route.fulfill({ contentType: "application/javascript", body: "" }));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const requested = [];
    page.on("request", (request) => requested.push(request.url()));

    await page.goto(base);
    assert.deepEqual(await page.locator("main > section").evaluateAll((sections) => sections.slice(0, 3).map((section) => section.classList[0])), [
      "home-hero", "home-news", "visual-section",
    ]);
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    assert.equal(await page.locator('a[href="/visual-library/"]').count() > 0, true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
    if (screenshots) await page.locator(".home-news").screenshot({ path: `${screenshots}/home-news-${name}.png` });
    await page.getByRole("link", { name: "瀏覽所有工程新聞" }).click();
    assert.match(await page.title(), /BuildScope Daily Construction News/);
    assert.match(await page.locator("[data-news-today]").innerText(), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
    assert.equal(requested.some((url) => url.includes("googletagmanager.com")), false, "Consent denied");
    assert.equal(requested.some((url) => url.includes("/news/search/")), false, "No archive downloaded on page load");
    assert.match(await page.getByRole("link", { name: /探索 BuildScope Learning Lab/ }).last().getAttribute("href"), /\/buildscope-learning-lab-1916$/);

    await page.getByRole("button", { name: "Cookie 設定" }).click();
    await page.getByRole("button", { name: "接受分析 Cookie" }).click();
    await page.waitForFunction(() => window.dataLayer?.some((row) => row[1] === "news_hub_view"));
    const hubViews = await page.evaluate(() => window.dataLayer?.filter((row) => row[1] === "news_hub_view").length);
    assert.equal(hubViews, 1, "Record the hub view once after consent is first granted");

    if (fixture) {
      const form = page.getByRole("search");
      await form.getByLabel("分類").selectOption("NEC及合約管理");
      await form.getByLabel("原文月份").selectOption("2026-12");
      await form.getByLabel("關鍵字").fill("KC-017");
      await form.getByRole("button", { name: "搜尋" }).click();
      await page.getByRole("status").filter({ hasText: "共 1 則" }).waitFor();
      assert.equal(new URL(page.url()).search, "");
      if (screenshots) await page.screenshot({ path: `${screenshots}/hub-${name}.png`, fullPage: true });

      const searchResults = page.getByRole("list", { name: "新聞搜尋結果" });
      await searchResults.getByRole("link", { name: /KC-017/ }).click();
      await page.getByRole("heading", { name: "發生咩事？" }).waitFor();
      await page.getByRole("heading", { name: "工程白話文觀點" }).waitFor();
      assert.equal(await page.locator("[data-news-preview] img").count(), 3);
      await page.locator("[data-news-preview] img").last().scrollIntoViewIfNeeded();
      for (const image of await page.locator("[data-news-preview] img").all()) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((img) => img.decode());
        assert.equal(await image.evaluate((img) => img.naturalWidth), 1080);
      }
      assert.equal(await page.locator("[data-cta-location=news_article][data-news-event=news_classroom_click]").count(), 1);
      assert.equal(await page.locator("[data-news-event=news_source_click]").count(), 1);
      assert.match(await page.locator('script[type="application/ld+json"]').textContent(), /"NewsArticle"/);
      assert.doesNotMatch(await page.content(), /HIDDEN-MEMBER-CONTENT/);
      assert.equal((await page.request.get(`${base}/images/news/test-ura/04.webp`)).status(), 404);
      assert.equal((await page.request.get(`${base}/images/news/test-ura/complete.pdf`)).status(), 404);
      assert.equal((await page.request.get(`${base}/news/test-held/`)).status(), 404);
      assert.match(await (await page.request.get(`${base}/sitemap.xml`)).text(), /\/news\/test-ura\//);
      await page.waitForFunction(() => window.dataLayer?.some((row) => row[1] === "news_preview_view"));
      const events = await page.evaluate(() => window.dataLayer?.map((row) => [row[0], row[1], row[2]]) ?? []);
      assert.equal(events.filter((row) => row[1] === "news_article_view").length, 1);
      assert.equal(events.some((row) => row[1] === "news_preview_view"), true);
      assert.doesNotMatch(JSON.stringify(events), /HIDDEN-MEMBER-CONTENT/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
      if (screenshots) await page.screenshot({ path: `${screenshots}/article-${name}.png`, fullPage: true });

      await page.goto(`${base}/news/archive/2026-12/`);
      await page.getByRole("link", { name: /下一頁/ }).click();
      await page.getByRole("link", { name: /上一頁/ }).waitFor();
    } else {
      assert.equal(await page.locator("[data-news-event=news_classroom_click]").count(), 0);
      assert.equal((await page.request.get(`${base}/news/northern-metropolis-procurement/`)).status(), 404);
      if (screenshots) await page.screenshot({ path: `${screenshots}/hub-${name}.png`, fullPage: true });
    }
    assert.deepEqual(errors, [], name);
    await context.close();
    console.log(`News Hub ${fixture ? "populated fixture" : "clean build"}: ${name} PASS`);
  }
} finally {
  await browser.close();
}
