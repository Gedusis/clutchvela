import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { prepareHostedPreview } from "./prepare-hosted-preview.mjs";

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "clutchvela-snapshot-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = path.join(root, "release"), output = path.join(root, "snapshot");
  await mkdir(input);
  await writeFile(path.join(input, "index.html"), "<html>ClutchVela</html>");
  return { input, output, projectId: "appgprj_test", sourceCommit: "test" };
}

test("prepares only browser files and a manifest with SPA routing", async t => {
  const args = await fixture(t);
  const report = await prepareHostedPreview(args);
  assert.equal(report.fileCount, 1);
  assert.equal(JSON.parse(await readFile(path.join(args.output, ".openai/hosting.json"))).static.not_found_handling, "single-page-application");
  assert.equal(await readFile(path.join(args.output, "dist/index.html"), "utf8"), "<html>ClutchVela</html>");
  assert.ok(!(await readdir(args.output)).includes(".git"));
  await assert.rejects(prepareHostedPreview(args), /already exists/);
});

for (const [filename, value, reason] of [
  [".env.local", "secret=value", /Hidden/],
  ["backup.sql", "select 1", /Unexpected/],
  ["app.js", "sk_test_fakePrivateCredential", /Private credential/],
  ["app.js", `eyJhbGciOiJIUzI1NiJ9.${Buffer.from('{"role":"service_role"}').toString("base64url")}.signature`, /Server JWT/],
]) test(`rejects ${filename}: ${reason}`, async t => {
  const args = await fixture(t);
  await writeFile(path.join(args.input, filename), value);
  await assert.rejects(prepareHostedPreview(args), reason);
  await assert.rejects(readFile(path.join(args.output, "dist/index.html")), { code: "ENOENT" });
});

test("allows the intended public anon key", async t => {
  const args = await fixture(t);
  await writeFile(path.join(args.input, "app.js"), `eyJhbGciOiJIUzI1NiJ9.${Buffer.from('{"role":"anon"}').toString("base64url")}.signature`);
  assert.equal((await prepareHostedPreview(args)).fileCount, 2);
});
