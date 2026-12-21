import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321";
const shots = process.env.SCREENSHOT_DIR || "/tmp/buildscope-phase1-screenshots";
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const gaRequests = [];
    page.on("request", (request) => { if (request.url().includes("googletagmanager.com/gtag/js")) gaRequests.push(request.url()); });
    await page.goto(`${base}/tools/retention/`);
    assert.match(await page.title(), /保留款計算機/);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: horizontal overflow`);
    assert.equal(gaRequests.length, 0, "GA must wait for consent");
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    await page.getByRole("button", { name: "計算保留款" }).click();
    assert.match(await page.locator("#retention-error").innerText(), /請填寫全部/);
    await page.locator('[name="payment"]').fill("100000");
    await page.locator('[name="percentage"]').fill("5");
    await page.locator('[name="cap"]').fill("15000");
    await page.locator('[name="previous"]').fill("14999.71");
    await page.getByRole("button", { name: "計算保留款" }).click();
    assert.equal(await page.locator("#current").innerText(), "0.29");
    assert.equal(await page.locator("#cumulative").innerText(), "15,000.00");
    // A full-page capture from a scrolled form otherwise paints the sticky header over inputs.
    await page.addStyleTag({ content: ".site-header{position:static!important}" });
    await page.screenshot({ path: `${shots}/retention-${name}.png`, fullPage: true });
    await page.getByRole("button", { name: "複製結果" }).click();
    await page.waitForFunction(() => document.querySelector("#copy-status")?.textContent?.includes("已複製") || document.querySelector("#copy-status")?.textContent?.includes("未能複製"));
    assert.match(await page.locator("#copy-status").innerText(), /已複製/);
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /本期保留款：0.29/);
    await page.locator('[name="previous"]').fill("15000.01");
    await page.getByRole("button", { name: "計算保留款" }).click();
    assert.match(await page.locator("#retention-error").innerText(), /不可超過上限/);
    await page.locator('[name="payment"]').fill("0.01");
    await page.locator('[name="percentage"]').fill("50");
    await page.locator('[name="cap"]').fill("1");
    await page.locator('[name="previous"]').fill("0");
    await page.getByRole("button", { name: "計算保留款" }).click();
    assert.equal(await page.locator("#current").innerText(), "0.01", "half-cent rounds up");
    assert.deepEqual(errors, []);
    assert.equal(gaRequests.length, 0, "denied consent must not load GA");
    await page.evaluate(() => window.BuildScopeAnalytics.setConsent("granted"));
    assert.equal(gaRequests.length, 1, "GA loads only after explicit consent");

    await page.goto(`${base}/blog/`);
    assert.equal(await page.locator(".post").count(), 4);
    assert.equal(await page.locator('a[href="/blog/hetao-ai-exchange-construction-market/"]').count() > 0, true);
    assert.equal(await page.locator('a[href="/blog/vo-instruction-payment-entitlement/"]').count() > 0, true);
    await page.locator("#article-search").fill("Site Possession");
    assert.equal(await page.locator(".post:visible").count(), 1);
    await page.locator('.post:visible a[href="/blog/government-land-release-site-possession-date/"]').first().click();
    assert.match(await page.locator("h1").innerText(), /Site Possession Date/);
    assert.equal(await page.locator(".article-head .category").innerText(), "合約管理");
    const accessCanonical = "https://buildscope-blog.com/blog/government-land-release-site-possession-date/";
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), accessCanonical);
    const accessArticle = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    assert.equal(accessArticle.mainEntityOfPage["@id"], accessCanonical);
    assert.equal(accessArticle.author["@type"], "Organization");
    assert.equal(accessArticle.datePublished, "2026-11-07T00:00:00.000Z");
    const accessImages = page.locator("article figure img");
    assert.equal(await accessImages.count(), 4);
    for (const image of await accessImages.all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
      assert.equal(await image.evaluate((element) => element.complete && element.naturalWidth > 0), true, `${name}: missing access article image`);
      assert.ok((await image.getAttribute("alt"))?.length > 10);
    }
    const accessCoverSize = await page.locator(".cover-figure img").boundingBox();
    assert.ok(accessCoverSize && Math.abs(accessCoverSize.width / accessCoverSize.height - 1400 / 790) < 0.02, `${name}: access cover is cropped`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: access article horizontal overflow`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addStyleTag({ content: ".site-header{position:static!important}" });
    await page.screenshot({ path: `${shots}/land-access-article-${name}.png`, fullPage: true });

    await page.goto(`${base}/blog/`);
    await page.locator("#article-search").fill("VO Instruction");
    assert.equal(await page.locator(".post:visible").count(), 1);
    await page.locator("#article-search").fill("不存在的文章");
    assert.equal(await page.locator("#no-results").isVisible(), true);

    await page.goto(`${base}/blog/vo-instruction-payment-entitlement/`);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    assert.equal(canonical, "https://buildscope-blog.com/blog/vo-instruction-payment-entitlement/");
    const article = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    assert.equal(article["@type"], "Article");
    assert.equal(article.mainEntityOfPage["@id"], canonical);
    assert.equal(article.author["@type"], "Organization");
    assert.equal(article.datePublished, "2026-10-31T00:00:00.000Z");
    assert.equal("dateModified" in article, false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: article horizontal overflow`);
    await page.screenshot({ path: `${shots}/article-${name}.png`, fullPage: true });

    await page.goto(`${base}/blog/subcontractor-cost-overrun-qs-guide/`);
    const newCanonical = "https://buildscope-blog.com/blog/subcontractor-cost-overrun-qs-guide/";
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), newCanonical);
    const newArticle = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    assert.equal(newArticle.mainEntityOfPage["@id"], newCanonical);
    assert.equal(newArticle.author["@type"], "Organization");
    assert.equal(newArticle.datePublished, "2026-11-01T00:00:00.000Z");
    assert.equal("dateModified" in newArticle, false);
    assert.equal(await page.locator("article figure img").count(), 4);
    for (const image of await page.locator("article figure img").all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
      assert.equal(await image.evaluate((element) => element.complete && element.naturalWidth > 0), true, `${name}: missing article image`);
      assert.ok((await image.getAttribute("alt"))?.length > 10);
    }
    const coverSize = await page.locator(".cover-figure img").boundingBox();
    assert.ok(coverSize && Math.abs(coverSize.width / coverSize.height - 1400 / 790) < 0.02, `${name}: cover is cropped`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: new article horizontal overflow`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addStyleTag({ content: ".site-header{position:static!important}" });
    await page.screenshot({ path: `${shots}/subcontractor-article-${name}.png`, fullPage: true });

    await page.goto(`${base}/blog/hetao-ai-exchange-construction-market/`);
    const hetaocanonical = "https://buildscope-blog.com/blog/hetao-ai-exchange-construction-market/";
    assert.match(await page.title(), /河套 AI Exchange 開幕/);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), hetaocanonical);
    const hetaoArticle = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    assert.equal(hetaoArticle.mainEntityOfPage["@id"], hetaocanonical);
    assert.equal(hetaoArticle.author["@type"], "Organization");
    assert.equal(hetaoArticle.datePublished, "2026-11-01T00:00:00.000Z");
    assert.equal("dateModified" in hetaoArticle, false);
    const hetaoImages = page.locator("article figure img");
    assert.equal(await hetaoImages.count(), 4);
    for (const image of await hetaoImages.all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
      assert.equal(await image.evaluate((element) => element.complete && element.naturalWidth > 0), true, `${name}: missing Hetao article image`);
      assert.ok((await image.getAttribute("alt"))?.length > 10);
    }
    const hetaoCoverSize = await page.locator(".cover-figure img").boundingBox();
    assert.ok(hetaoCoverSize && Math.abs(hetaoCoverSize.width / hetaoCoverSize.height - 1400 / 790) < 0.02, `${name}: Hetao cover is cropped`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: Hetao article overflow`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addStyleTag({ content: ".site-header{position:static!important}" });
    await page.screenshot({ path: `${shots}/hetao-article-${name}.png`, fullPage: true });

    await page.goto(`${base}/read/method-statement-use/`);
    const slides = page.locator("[data-slide]");
    assert.equal(await slides.count(), 10);
    const sources = await slides.locator("img").evaluateAll((images) => images.map((image) => image.getAttribute("src")));
    assert.deepEqual(sources, Array.from({ length: 10 }, (_, i) => `/images/readers/method-statement-use/${String(i + 1).padStart(2, "0")}.png`));
    for (const src of sources) assert.equal((await page.request.get(new URL(src, base).toString())).status(), 200);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: Reader overflow`);
    await page.goto(`${base}/visual-library/`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${name}: Library overflow`);
    assert.equal(await page.locator('a[href="/read/method-statement-use/"]').count() > 0, true);
    assert.deepEqual(errors, []);
    await context.close();
  }

  // Tree protection Reader: all nine supplied slides are public until a topic-specific course is available.
  for (const [name, width, height] of [["desktop", 1440, 900], ["mobile-small", 360, 800], ["mobile", 390, 844], ["mobile-tall", 412, 915], ["mobile-wide", 430, 932]]) {
    const mobile = width < 768;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const response = await page.goto(`${base}/read/tree-protection-programme/`);
    assert.equal(response.status(), 200);
    assert.match(await page.title(), /樹.*Programme.*BuildScope Visual Reader/);
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    const carousel = page.locator("[data-carousel]");
    const nav = page.locator("[data-preview-navigator]");
    const stage = carousel.locator("[data-stage]");
    const publicPages = Array.from({ length: 9 }, (_, index) => index + 1);
    const paths = publicPages.map(n => `/images/readers/tree-protection-programme/${String(n).padStart(2, "0")}.webp`);
    assert.deepEqual(await carousel.locator("[data-slide] img").evaluateAll(images => images.map(image => image.getAttribute("src"))), paths);
    assert.equal(await nav.locator("[data-original-page]").count(), 9);
    assert.equal(await nav.locator("[data-locked-page]").count(), 0);
    assert.equal(await page.locator("[data-reader-preview-floating-cta]").count(), 0);
    assert.equal(await page.locator('a[href*="/classroom/"]').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await stage.scrollIntoViewIfNeeded();
    if (mobile) {
      const client = await context.newCDPSession(page);
      const box = await stage.boundingBox();
      const x = box.x + box.width * 0.75;
      const y = Math.max(box.y + 20, 150);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 100, y }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else {
      await carousel.getByRole("button", { name: "下一張" }).click();
    }
    await page.waitForFunction(() => document.querySelector("[data-carousel]").dataset.activeIndex === "1");
    for (const [i, path] of paths.entries()) {
      const button = nav.locator(`[data-original-page="${i + 1}"]`);
      await button.click();
      assert.equal(await button.getAttribute("aria-current"), "true");
      const picture = carousel.locator('[data-slide][aria-hidden="false"] img');
      assert.equal(await picture.getAttribute("src"), path);
      await picture.evaluate(image => image.decode());
      assert.equal(await picture.evaluate(image => `${image.naturalWidth}×${image.naturalHeight}`), "1229×1536");
    }
    await nav.getByRole("button", { name: "放大原圖" }).click();
    const dialog = page.getByRole("dialog", { name: "放大工程圖解" });
    assert.equal(await dialog.isVisible(), true);
    assert.match(await dialog.locator("img").getAttribute("src"), /\/09\.webp$/);
    await page.keyboard.press("Escape");
    assert.equal(await dialog.isVisible(), false);
    await nav.locator('[data-original-page="1"]').click();
    await nav.evaluate(element => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${shots}/tree-protection-${name}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    await page.goto(`${base}/visual-library/`);
    assert.ok(await page.locator('a[href="/read/tree-protection-programme/"]').count());
    console.log(`Tree protection Reader: ${name} ${width}×${height} passed.`);
    await context.close();
  }

  // Fire services contractor supervision Reader: all nine supplied slides are public until a topic-specific course is available.
  for (const [name, width, height] of [["desktop", 1440, 900], ["mobile-small", 360, 800], ["mobile", 390, 844], ["mobile-tall", 412, 915], ["mobile-wide", 430, 932]]) {
    const mobile = width < 768;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const response = await page.goto(`${base}/read/fire-services-contractor-supervision/`);
    assert.equal(response.status(), 200);
    assert.match(await page.title(), /消防工程.*BuildScope Visual Reader/);
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    const carousel = page.locator("[data-carousel]");
    const nav = page.locator("[data-preview-navigator]");
    const stage = carousel.locator("[data-stage]");
    const publicPages = Array.from({ length: 9 }, (_, index) => index + 1);
    const paths = publicPages.map(n => `/images/readers/fire-services-contractor-supervision/${String(n).padStart(2, "0")}.webp`);
    assert.deepEqual(await carousel.locator("[data-slide] img").evaluateAll(images => images.map(image => image.getAttribute("src"))), paths);
    assert.equal(await nav.locator("[data-original-page]").count(), 9);
    assert.equal(await nav.locator("[data-locked-page]").count(), 0);
    assert.equal(await page.locator("[data-reader-preview-floating-cta]").count(), 0);
    assert.equal(await page.locator('a[href*="/classroom/"]').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await stage.scrollIntoViewIfNeeded();
    if (mobile) {
      const client = await context.newCDPSession(page);
      const box = await stage.boundingBox();
      const x = box.x + box.width * 0.75;
      const y = Math.max(box.y + 20, 150);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 100, y }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else {
      await carousel.getByRole("button", { name: "下一張" }).click();
    }
    await page.waitForFunction(() => document.querySelector("[data-carousel]").dataset.activeIndex === "1");
    for (const [i, path] of paths.entries()) {
      const button = nav.locator(`[data-original-page="${i + 1}"]`);
      await button.click();
      assert.equal(await button.getAttribute("aria-current"), "true");
      const picture = carousel.locator('[data-slide][aria-hidden="false"] img');
      assert.equal(await picture.getAttribute("src"), path);
      await picture.evaluate(image => image.decode());
      assert.equal(await picture.evaluate(image => `${image.naturalWidth}×${image.naturalHeight}`), `${[1229,1165,1165,1165,1165,1165,1152,1229,1229][i]}×1536`);
      assert.equal(await picture.evaluate(image => getComputedStyle(image).objectFit), "contain");
    }
    await nav.getByRole("button", { name: "放大原圖" }).click();
    const dialog = page.getByRole("dialog", { name: "放大工程圖解" });
    assert.equal(await dialog.isVisible(), true);
    assert.match(await dialog.locator("img").getAttribute("src"), /\/09\.webp$/);
    await page.keyboard.press("Escape");
    assert.equal(await dialog.isVisible(), false);
    await nav.locator('[data-original-page="1"]').click();
    await nav.evaluate(element => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${shots}/fire-services-contractor-supervision-${name}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    await page.goto(`${base}/visual-library/`);
    assert.ok(await page.locator('a[href="/read/fire-services-contractor-supervision/"]').count());
    console.log(`Fire services contractor supervision Reader: ${name} ${width}×${height} passed.`);
    await context.close();
  }
  console.log(`Browser QA passed; screenshots: ${shots}`);
} finally { await browser.close(); }
