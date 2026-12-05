import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const width of [320, 375, 390, 430, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      (process.env.PREVIEW_URL || "http://127.0.0.1:4321") +
        "/tools/construction-ai-investment-assessment/",
    );
    const cookie = page.getByRole("button", { name: "只使用必要 Cookie" });
    if (await cookie.isVisible()) await cookie.click();
    await page.locator("#calculate").click();
    assert.match(await page.locator("#status").innerText(), /有效值/);
    await page.locator("#example").click();
    assert.match(await page.locator("#results").innerText(), /99,000/);
    await page
      .locator("#ai-tool details")
      .evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow at " + width,
    );
    await page.locator("[name=BeforeOutput]").fill("100");
    await page.locator("[name=PilotOutput]").fill("125");
    await page.locator("[name=BeforeCost]").fill("4000");
    await page.locator("[name=PilotCost]").fill("3000");
    await page.locator("#calculate").click();
    assert.match(
      await page.locator("#results").innerText(),
      /Stronger Business Case/,
    );
    assert.match(await page.locator("#results").innerText(), /176,000|200,000/);
    await page.locator("[name=slabourCut]").focus();
    await page.keyboard.press("End");
    assert.match(await page.locator("#svallabourCut").innerText(), /100%/);
    await page.locator("#save").click();
    await page.reload();
    assert.equal(await page.locator("[name=PilotCost]").inputValue(), "3000");
    const download = page.waitForEvent("download");
    await page.locator("#csv").click();
    assert.equal(
      (await download).suggestedFilename(),
      "BuildScope-AI-assessment.csv",
    );
    await page.emulateMedia({ media: "print" });
    assert.ok(await page.locator("#results").isVisible());
    await page.emulateMedia({ media: "screen" });
    await page.locator("#reset").click();
    assert.equal(await page.locator("[name=project]").inputValue(), "");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + "px passed");
  }
} finally {
  await browser.close();
}
