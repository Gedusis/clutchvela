// Run with a local Playwright + axe installation; never touches payments or real user records.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const root =
  process.env.CLUTCHVELA_BROWSER_TOOLS ||
  process.env.TEMP + "/cv-launch-qa/node_modules";
const { chromium } = require(root + "/playwright");
const { default: AxeBuilder } = require(root + "/@axe-core/playwright");
const origin = process.env.CLUTCHVELA_PREVIEW || "http://127.0.0.1:8175";
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin))
  throw Error("Interface audit requires a local preview");
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const report = [];
await mkdir(".openai/qa", { recursive: true });
try {
  for (const width of [360, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    for (const path of [
      "/",
      "/configure?game=valorant&service=rank",
      "/configure?game=cs2&service=map",
      "/aim-training",
      "/auth",
      "/auth?mode=signup",
      "/auth?mode=recovery",
      "/reset-password",
      "/request?game=Valorant&topic=Online+coaching",
      "/membership",
      "/team",
      "/results",
      "/checkout?game=cs2&service=rank&fromRating=5000&toRating=6000&region=EU&mode=solo",
    ]) {
      const errors = [],
        handler = (error) => errors.push(error.message);
      page.on("pageerror", handler);
      await page.goto(origin + path);
      await page.waitForLoadState("networkidle");
      if (
        await page
          .getByRole("button", { name: "Essential only", exact: true })
          .count()
      )
        await page
          .getByRole("button", { name: "Essential only", exact: true })
          .click();
      const overflow = await page.evaluate(() => ({
        actual: document.documentElement.scrollWidth,
        viewport: innerWidth,
      }));
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const violations = result.violations.map((item) => ({
        id: item.id,
        impact: item.impact,
        nodes: item.nodes.map((node) => ({
          target: node.target,
          summary: node.failureSummary,
        })),
      }));
      report.push({ width, path, overflow, errors, violations });
      console.log(
        `${width} ${path}: overflow=${overflow.actual > width}, violations=${violations.length}, errors=${errors.length}`,
      );
      if (path === "/aim-training" && width === 390)
        await page.screenshot({
          path: ".openai/qa/training-mobile.png",
          fullPage: true,
        });
      page.off("pageerror", handler);
    }
    await context.close();
  }
} finally {
  await writeFile(".openai/qa/interface.json", JSON.stringify(report, null, 2));
  await browser.close();
}
if (
  report.some(
    (row) =>
      row.errors.length ||
      row.overflow.actual > row.width ||
      row.violations.length,
  )
)
  process.exitCode = 1;
