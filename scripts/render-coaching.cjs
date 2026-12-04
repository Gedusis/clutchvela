// Render with: node scripts/render-coaching.cjs [path-to-playwright-package]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.argv[2] || "playwright");
const { transformSync } = require("esbuild");
const root = path.resolve(__dirname, "..");
const portrait = process.argv.includes("--portrait");

async function render() {
  const bundle = transformSync(
    fs.readFileSync(path.join(root, "src/lib/aimScene.ts"), "utf8"),
    {
      loader: "ts",
      format: "iife",
      globalName: "AimScene",
      target: "es2020",
    },
  ).code;
  const html = fs
    .readFileSync(
      path.join(
        root,
        portrait
          ? "scripts/coaching-portrait.html"
          : "scripts/coaching-film.html",
      ),
      "utf8",
    )
    .replace("<!-- AIM_SCENE_BUNDLE -->", "<script>" + bundle + "</script>");
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: portrait
        ? { width: 720, height: 1280 }
        : { width: 1280, height: 720 },
    });
    await page.setContent(html);
    const stem = portrait
      ? "clutchvela-coaching-vertical"
      : "clutchvela-coaching";
    await page
      .locator("canvas")
      .screenshot({
        path: path.join(root, "public/media/" + stem + "-poster.png"),
      });
    const data = await page.evaluate(() => window.renderFilm());
    const bytes = Buffer.from(data.split(",")[1], "base64");
    fs.writeFileSync(path.join(root, "public/media/" + stem + ".webm"), bytes);
    console.log("Created 35-second film", bytes.length, "bytes");
  } finally {
    await browser.close();
  }
}
render().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
