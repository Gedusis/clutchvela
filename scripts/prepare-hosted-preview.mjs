// Local preparation only. Upload/deployment is a separate, explicitly authorized step.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensions = new Set(".css .html .ico .jpg .jpeg .js .mp4 .png .svg .txt .vtt .webm .xml .webp .avif .woff .woff2 .ttf .mp3 .ogg".split(" "));
const textExtensions = new Set(".css .html .js .svg .txt .vtt .xml".split(" "));

function inspectText(text, filename) {
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk|rk)_(?:live|test)_[a-zA-Z0-9]+|\bsb_secret_[a-zA-Z0-9_-]+/.test(text))
    throw Error(`Private credential detected in ${filename}`);
  for (const token of text.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)) {
    let payload;
    try { payload = JSON.parse(Buffer.from(token[0].split(".")[1], "base64url").toString()); } catch { continue; }
    if (payload.role === "service_role") throw Error(`Server JWT detected in ${filename}`);
  }
}

export async function prepareHostedPreview({ input, output, projectId, sourceCommit }) {
  if (!/^appgprj_[a-zA-Z0-9]+$/.test(projectId)) throw Error("A valid existing Sites project ID is required");
  const inputPath = path.resolve(input);
  const outputPath = path.resolve(output);
  const relative = path.relative(inputPath, outputPath);
  if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative)))
    throw Error("Output must be outside the build folder");
  if (await lstat(outputPath).catch(error => { if (error.code !== "ENOENT") throw error; }))
    throw Error("Output already exists; choose a new empty snapshot path");

  const files = [];
  async function visit(directory, prefix = "") {
    if (!(await lstat(directory)).isDirectory() || (await lstat(directory)).isSymbolicLink())
      throw Error("Build directory must be a regular directory");
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const filename = path.posix.join(prefix, entry.name);
      if (entry.name.startsWith(".")) throw Error(`Hidden build entry rejected: ${filename}`);
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) { await visit(full, filename); continue; }
      if (!entry.isFile() || !extensions.has(path.extname(entry.name).toLowerCase()))
        throw Error(`Unexpected build entry rejected: ${filename}`);
      const bytes = await readFile(full);
      if (textExtensions.has(path.extname(entry.name).toLowerCase())) inspectText(bytes.toString("utf8"), filename);
      files.push({ path: filename, bytes, sha256: createHash("sha256").update(bytes).digest("hex") });
    }
  }
  await visit(inputPath);
  if (!files.some(file => file.path === "index.html")) throw Error("Build index.html is missing");
  // All checks complete before writing any snapshot files. Never copy source history or env files.
  await mkdir(path.join(outputPath, ".openai"), { recursive: true });
  for (const file of files) {
    const destination = path.join(outputPath, "dist", file.path);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, file.bytes, { flag: "wx" });
  }
  await writeFile(path.join(outputPath, ".openai/hosting.json"), JSON.stringify({
    project_id: projectId,
    static: { directory: "dist", not_found_handling: "single-page-application" },
  }, null, 2) + "\n");
  await writeFile(path.join(outputPath, ".gitignore"), ".env*\n*.local\n*.log\nnode_modules/\n.openai/*\n!.openai/hosting.json\n");
  const report = {
    sourceCommit, fileCount: files.length, totalBytes: files.reduce((sum, file) => sum + file.bytes.length, 0),
    checks: { allowedBrowserFilesOnly: true, noPrivateCredentialsDetected: true, noSourceHistoryCopied: true },
    files: files.map(({ path: filename, bytes, sha256 }) => ({ path: filename, bytes: bytes.length, sha256 })),
  };
  await writeFile(path.join(outputPath, "snapshot.json"), JSON.stringify(report, null, 2) + "\n");
  await writeFile(path.join(outputPath, "README.md"),
    `# ClutchVela private preview\n\nBrowser assets built from GitHub source commit ${sourceCommit}.\n\nNo backend code, Git history, local environment files or server keys are included. Public Supabase connection settings are intentionally part of the browser app. Supabase authorization remains enforced by the existing backend.\n\nThis snapshot is prepared locally; preparation does not upload or deploy anything.\n`);
  return { output: outputPath, sourceCommit, fileCount: report.fileCount, totalBytes: report.totalBytes, checks: report.checks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const projectId = process.argv[2];
  const output = process.argv[3] || path.join(root, ".openai/hosted-preview", new Date().toISOString().replaceAll(/[:.]/g, "-"));
  const sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  console.log(JSON.stringify(await prepareHostedPreview({ input: path.join(root, "release"), output, projectId, sourceCommit }), null, 2));
}
