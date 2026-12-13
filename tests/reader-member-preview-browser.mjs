import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { readerMemberPreview } from "../src/data/reader-member-preview.ts";

const origin = process.env.PREVIEW_URL ?? "http://127.0.0.1:4321";
const baseline = process.env.BASELINE_URL;
const shots = process.env.SCREENSHOT_DIR;
const url = `${origin}/read/${readerMemberPreview.slug}/`;
const assetPath = "/images/readers/practical-completion/";
const classroom = "https://www.skool.com/buildscope-learning-lab-1916/classroom/4ece8fab?md=8652de48f09b4411baae06bfa23c9d0f";
const sizes = [["desktop", 1440, 900], ["mobile", 390, 844], ["mobile-small", 360, 800], ["mobile-tall", 412, 915], ["mobile-wide", 430, 932], ["tablet", 768, 1024]];
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
if (shots) await mkdir(shots, { recursive: true });

const screenshot = async (target, filename, options) => {
  if (shots) await target.screenshot({ ...options, path: join(shots, filename) });
};

async function seo(page) {
  return page.evaluate(() => ({
    head: [...document.head.querySelectorAll("title, meta, link[rel=canonical], script[type='application/ld+json']")].map((element) => element.outerHTML),
    article: [...document.querySelectorAll(".reader-header, .reader-note")].map((element) => element.textContent.trim()),
  }));
}

try {
  for (const [name, width, height] of sizes) {
    const mobile = width < 768;
    const reducedMotion = name === "mobile-small";
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: reducedMotion ? "reduce" : "no-preference",
    });
    const page = await context.newPage();
    const errors = [];
    const images = [];
    let gaScriptRequests = 0;
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    page.on("request", (request) => { if (request.url().includes(assetPath)) images.push(new URL(request.url()).pathname); });
    await context.route("https://www.googletagmanager.com/gtag/js?*", (route) => {
      gaScriptRequests++;
      return route.fulfill({ contentType: "application/javascript", body: "" });
    });
    await context.route("https://www.skool.com/**", (route) => route.fulfill({ body: "Classroom destination test" }));
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    assert.match(await page.title(), /Practical Completion.*BuildScope Visual Reader/);
    const carousel = page.locator("[data-carousel]");
    const stage = carousel.locator("[data-stage]");
    const floatingCTA = page.locator("[data-reader-preview-floating-cta]");
    const nav = page.locator("[data-preview-navigator]");
    const card = page.locator("#reader-learning-lab");
    const picture = carousel.locator('[data-slide][aria-hidden="false"] img');
    const cardLink = card.getByRole("link");
    const floatingLink = floatingCTA.locator("a");
    const locked = nav.locator("[data-locked-page]");
    const viewportsFit = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    assert.equal(await viewportsFit(), true);
    assert.equal(await carousel.locator("[data-slide]").count(), 2);
    assert.equal(await locked.count(), 7);
    assert.equal(await cardLink.getAttribute("href"), classroom);
    assert.equal(await floatingLink.getAttribute("href"), classroom);
    assert.equal(await floatingCTA.isVisible(), false);
    await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
    assert.equal(gaScriptRequests, 0);
    await screenshot(page, `after-${name}.png`, { fullPage: true });

    if (baseline) {
      const before = await context.newPage();
      await before.goto(`${baseline}/read/${readerMemberPreview.slug}/`);
      await before.getByRole("button", { name: "只使用必要 Cookie" }).click();
      assert.deepEqual(await seo(page), await seo(before), `${name}: metadata or editorial content changed`);
      if (name === "desktop" || name === "mobile") {
        await screenshot(before, `before-${name}.png`, { fullPage: true });
      }
      await before.close();
      await page.bringToFront();
    }

    if (mobile) {
      const bringDirectoryTo = (ratio) => nav.evaluate((element, ratio) => {
        const { bottom } = element.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + bottom - window.innerHeight * ratio, behavior: "instant" });
      }, ratio);
      const waitForFloatingCTA = (visible) => page.waitForFunction((visible) => {
        const element = document.querySelector("[data-reader-preview-floating-cta]");
        return element.hasAttribute("data-visible") === visible
          && getComputedStyle(element).opacity === (visible ? "1" : "0");
      }, visible);

      await bringDirectoryTo(1.03);
      await waitForFloatingCTA(false);
      await bringDirectoryTo(0.98);
      await waitForFloatingCTA(true);
      assert.equal(await floatingCTA.evaluate((element) => getComputedStyle(element).position), "fixed");
      assert.equal(await floatingCTA.evaluate((element) => getComputedStyle(element).transitionDuration === "0s"), reducedMotion);

      const directoryBox = await nav.boundingBox();
      const floatingBox = await floatingCTA.boundingBox();
      const mainBox = await cardLink.boundingBox();
      const cookiesBox = await page.locator("[data-analytics-preferences]").boundingBox();
      assert.ok(directoryBox && floatingBox && mainBox && cookiesBox);
      const artworkBox = await stage.boundingBox();
      assert.ok(artworkBox && artworkBox.y + artworkBox.height < floatingBox.y, "the floating CTA clears the image");
      assert.ok(directoryBox.y + directoryBox.height > height - 24, "the floating CTA appears as the directory bottom enters the viewport");
      await bringDirectoryTo(0.7);
      await waitForFloatingCTA(true);
      const scrolledBox = await floatingCTA.boundingBox();
      assert.ok(scrolledBox && Math.abs(scrolledBox.y - floatingBox.y) < 1, "the CTA stays fixed as the directory scrolls");
      assert.ok(mainBox.y - floatingBox.y >= 120, "the CTA has room to stay visible while scrolling");
      assert.ok(floatingBox.y + floatingBox.height <= cookiesBox.y, "the floating CTA clears Cookie Settings");
      await screenshot(page, `floating-cta-${name}.png`);

      if (name === "mobile-wide") {
        await page.locator("[data-analytics-preferences]").click();
        await waitForFloatingCTA(false);
        await page.getByRole("button", { name: "只使用必要 Cookie" }).click();
        await waitForFloatingCTA(true);
      }

      await cardLink.evaluate((element) => {
        const floating = document.querySelector("[data-reader-preview-floating-cta]");
        const { top } = element.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + top - floating.offsetTop + 16, behavior: "instant" });
      });
      await waitForFloatingCTA(false);
      assert.equal(await floatingCTA.evaluate((element) => element.inert), true);

      await bringDirectoryTo(0.98);
      await waitForFloatingCTA(true);
      await bringDirectoryTo(1.03);
      await waitForFloatingCTA(false);

      await bringDirectoryTo(0.98);
      await waitForFloatingCTA(true);
      const [popup] = await Promise.all([page.waitForEvent("popup"), floatingLink.click()]);
      await popup.waitForURL(classroom);
      await popup.close();
    }

    const analytics = await page.evaluate(() => document.body.dataset.ga4DebugMode === "true");
    if (analytics) {
      await page.evaluate(() => window.BuildScopeAnalytics.setConsent("granted"));
      await page.waitForFunction(() => window.__BUILDSCOPE_ANALYTICS_ENABLED__);
      if (mobile) {
        const [popup] = await Promise.all([page.waitForEvent("popup"), floatingLink.click()]);
        await popup.waitForURL(classroom);
        await popup.close();
      }
    }

    await stage.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    if (analytics) {
      await page.waitForFunction(() => JSON.parse(document.documentElement.dataset.ga4DebugEvents ?? "[]")
        .some((event) => event.name === "visual_preview_view"));
    }
    assert.equal(await carousel.locator("[data-current]").textContent(), "1");
    assert.match(await picture.getAttribute("src"), /\/01\.webp$/);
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
    assert.equal(await carousel.locator("[data-current]").textContent(), "2");
    assert.match(await picture.getAttribute("src"), /\/07\.webp$/);
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-slide][aria-hidden="false"] img');
      return image?.complete && image.naturalWidth > 0;
    });
    assert.equal(await picture.evaluate((img) => `${img.naturalWidth}×${img.naturalHeight}`), "1229×1536");
    assert.equal(await nav.locator('[data-original-page="7"]').getAttribute("aria-current"), "true");
    await screenshot(carousel, `carousel-${name}.png`);
    await nav.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await screenshot(nav, `navigation-${name}.png`);

    await nav.getByRole("button", { name: "放大原圖" }).click();
    const dialog = page.getByRole("dialog", { name: "放大工程圖解" });
    assert.equal(await dialog.isVisible(), true);
    assert.match(await dialog.locator("img").getAttribute("src"), /\/07\.webp$/);
    await page.keyboard.press("Escape");
    assert.equal(await dialog.isVisible(), false);

    await nav.locator('[data-original-page="1"]').click();
    await nav.locator('[data-original-page="7"]').click();
    await locked.first().click();
    assert.equal(new URL(page.url()).hash, "#reader-learning-lab");
    assert.equal(await card.evaluate((element) => element === document.activeElement), true);
    if (mobile) {
      await page.waitForFunction(() => document.querySelector("[data-reader-preview-floating-cta]").inert);
    }
    assert.equal(await viewportsFit(), true);
    assert.equal(await card.locator('a[href$=".pdf"]').count(), 0);
    await screenshot(card, `card-${name}.png`);
    const [popup] = await Promise.all([page.waitForEvent("popup"), cardLink.click()]);
    await popup.waitForURL(classroom);
    await popup.close();

    if (analytics) {
      const events = await page.evaluate(() => JSON.parse(document.documentElement.dataset.ga4DebugEvents ?? "[]"));
      const sample = events.filter(({ parameters }) => parameters.article_slug === "practical-completion");
      const views = sample.filter(({ name }) => name === "visual_preview_view");
      assert.deepEqual(views.map(({ parameters }) => parameters.slide_number), [1, 7]);
      assert.equal(sample.filter(({ name }) => name === "visual_preview_complete").length, 1);
      assert.equal(sample.filter(({ name }) => name === "locked_slide_click").length, 1);
      assert.equal(sample.find(({ name }) => name === "locked_slide_click").parameters.slide_number, 2);
      assert.equal(sample.filter(({ name }) => name === "learning_lab_cta_click").length, 1);
      const directoryClicks = sample.filter(({ name }) => name === "floating_cta_click");
      assert.deepEqual(directoryClicks.map(({ parameters }) => parameters.cta_position), mobile ? ["directory"] : []);
      assert.equal(events.filter(({ name }) => name === "skool_cta_click").length, 0);
      const dispatched = await page.evaluate(() => window.dataLayer
        .filter((entry) => entry[0] === "event" && entry[2]?.article_slug === "practical-completion")
        .map((entry) => entry[1]));
      assert.deepEqual(dispatched, sample.map(({ name }) => name));
      assert.ok(sample.every(({ parameters }) => parameters.preview_count === 2 && parameters.total_slide_count === 9));
    }
    assert.deepEqual([...new Set(images)].sort(), [`${assetPath}01.webp`, `${assetPath}07.webp`]);
    assert.deepEqual(errors, []);
    if (name === "desktop") {
      for (const index of [2, 3, 4, 5, 6, 8, 9]) {
        const path = `${assetPath}${String(index).padStart(2, "0")}.webp`;
        const lockedAsset = await context.request.get(new URL(path, origin).href);
        assert.equal(lockedAsset.status(), 404, path);
      }
    }
    await context.close();
    console.log(`${name} ${width}×${height}: Reader, zoom, navigation, CTA, Classroom destination, analytics and image requests passed.`);
  }
} finally {
  await browser.close();
}
