import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (name) => readFile(new URL(`../${name}`, import.meta.url), "utf8");

test("app shell contains PWA metadata and local assets", async () => {
  const html = await read("index.html");
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /apple-touch-icon\.png/);
  assert.match(html, /type="module" src="\.\/app\.js"/);
  assert.doesNotMatch(html, /https?:\/\//);
});

test("manifest is installable and path-safe for GitHub Pages", async () => {
  const manifest = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ["192x192", "512x512"]);
});

test("service worker caches the complete local app shell", async () => {
  const worker = await read("sw.js");
  for (const file of ["index.html", "styles.css", "app.js", "routine-core.js", "manifest.webmanifest"]) {
    assert.match(worker, new RegExp(file.replace(".", "\\.")));
  }
});
