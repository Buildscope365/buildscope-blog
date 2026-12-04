import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321";
const paths = [
  "/learning-lab/",
  ...["nec4", "ai-m365", "pnrc", "dewatering"].flatMap((slug) => [
    `/learning-lab/${slug}/`,
    `/learning-lab/${slug}/preview/`,
  ]),
];
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await page.goto(base);
    assert.equal(await page.locator('a[href^="/learning-lab/"]').count(), 0);
    for (const path of paths) {
      const response = await page.request.get(new URL(path, base).href);
      assert.equal(response.status(), 404, path);
    }
    await page.close();
  }
  console.log("Learning Lab catalogue, course pages and previews return 404.");
} finally {
  await browser.close();
}
