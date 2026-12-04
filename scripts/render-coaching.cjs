// Render with: node scripts/render-coaching.cjs [path-to-playwright-package]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.argv[2] || "playwright");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const portrait = process.argv.includes("--portrait");

async function render() {
  const compiled = ts.transpileModule(
    fs.readFileSync(path.join(root, "src/lib/aimScene.ts"), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    },
  ).outputText;
  const bundle = "var AimScene={};(function(exports){" + compiled + "})(AimScene);";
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
  const voiceFolder = path.join(root, ".openai/generated-voice");
  const voice = fs.existsSync(path.join(voiceFolder, "0.wav")) ? [0,1,2,3,4].map(i => fs.readFileSync(path.join(voiceFolder, i + ".wav")).toString("base64")) : [];
  if (!voice.length) throw Error("Generate narration first with scripts/generate-coaching-voice.ps1");
  const narration = `<script>window.prepareNarration=async function(stream){
    const clips=${JSON.stringify(voice)};if(!clips.length)return{start(){},close(){}};
    const audio=new AudioContext(),destination=audio.createMediaStreamDestination();
    const buffers=await Promise.all(clips.map(async source=>audio.decodeAudioData(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer)));
    stream.addTrack(destination.stream.getAudioTracks()[0]);await audio.resume();
    return{start(){const edges=[0,5,12,23,30,35],begin=audio.currentTime+.12;buffers.forEach((buffer,i)=>{const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;source.playbackRate.value=Math.max(1,buffer.duration/(edges[i+1]-edges[i]-.7));gain.gain.value=.85;source.connect(gain);gain.connect(destination);source.start(begin+edges[i]+.25)})},close(){audio.close()}};
  };</script>`;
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
    await page.addScriptTag({ content: narration.replace(/^<script>|<\/script>$/g, "") });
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
