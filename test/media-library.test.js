"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mod = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");

const SRC = path.join(__dirname, "..", "renderer", "src");
const SRC_URL = pathToFileURL(SRC).href + "/";

mod.registerHooks({ load: (url, ctx, next) => (url.startsWith(SRC_URL) ? { format: "module", source: fs.readFileSync(fileURLToPath(url)), shortCircuit: true } : next(url, ctx)) });

// What the renderer needs from a browser, and a pm whose media.add answers
// from a list.
const answers = [];
const added = [];
const listeners = {};
globalThis.window = {
  apm: {
    mode: "desktop", platform: "darwin", files: {},
    on: (event, cb) => { listeners[event] = cb; return () => {}; },
    call: async (method, params) => {
      if (method === "media.add") {
        added.push(params.path);
        const a = answers.shift();
        if (a) throw Object.assign(new Error(a), { code: a });
        return { id: "x" };
      }
      return {};
    }
  }
};
globalThis.location = { hash: "" };
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.Image = class { decode() { return Promise.reject(new Error("no pictures here")); } };

const load = (name) => import(pathToFileURL(path.join(SRC, "lib", name)).href);
const DAY = 86400000;
const NOW = new Date(2026, 11, 22, 15).getTime();
const file = (o) => Object.assign({ id: "a", name: "A", fileName: "a.jpg", mime: "image/jpeg", size: 1, addedAt: NOW }, o);

test("files are grouped by recency, then by month", async () => {
  const { groupByDate } = await load("media.js");
  const at = (n) => file({ addedAt: NOW - n * DAY });
  const groups = groupByDate([at(0), at(0), at(3), at(12), at(40), at(41), at(380), file({ addedAt: 0 })], NOW);
  assert.deepEqual(groups.map((g) => [g.label, g.items.length]), [["Today", 2], ["This week", 1], ["This month", 1], ["November", 2], ["December 2025", 1], ["Earlier", 1]]);
});

test("files sort by date, name and size", async () => {
  const { sortFiles } = await load("media.js");
  const items = [file({ name: "IMG 10", size: 5, addedAt: 2 }), file({ name: "img 2", size: 9, addedAt: 3 }), file({ name: "Boat", size: 7, addedAt: 1 })];
  const names = (sort) => sortFiles(items, sort).map((x) => x.name);
  assert.deepEqual(names("newest"), ["img 2", "IMG 10", "Boat"]);
  assert.deepEqual(names("oldest"), ["Boat", "IMG 10", "img 2"]);
  assert.deepEqual(names("name"), ["Boat", "img 2", "IMG 10"]);
  assert.deepEqual(names("size"), ["img 2", "Boat", "IMG 10"]);
});

test("a file's kind comes from its extension, or its type without one", async () => {
  const { kindLabel, typeOf, previewOnly } = await load("media.js");
  assert.equal(kindLabel(file({ fileName: "a.jpeg" })), "JPG");
  assert.equal(kindLabel(file({ fileName: "scan", mime: "image/svg+xml" })), "SVG");
  assert.deepEqual([typeOf("a.MOV"), typeOf("a.m4a"), typeOf("a.png"), typeOf("clip", "video/mp4")], ["video", "audio", "photo", "video"]);
  assert.equal(previewOnly(file({ fileName: "a.HEIC", mime: "" })), true);
  assert.equal(previewOnly(file({})), false);
});

test("a thumbnail's shape is read from its header", async () => {
  const { thumbRatio } = await load("media.js");
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.alloc(14), Buffer.from([0xff, 0xc0, 0, 17, 8, 0, 200, 1, 44]), Buffer.alloc(40)]);
  assert.equal(thumbRatio("data:image/jpeg;base64," + jpeg.toString("base64")), 300 / 200);
  const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.from([0, 0, 0, 13]), Buffer.from("IHDR"), Buffer.from([0, 0, 0, 90, 0, 0, 0, 120]), Buffer.alloc(20)]);
  assert.equal(thumbRatio("data:image/png;base64," + png.toString("base64")), 90 / 120);
  assert.equal(thumbRatio(null), 0);
  assert.equal(thumbRatio("data:image/jpeg;base64,AAAA"), 0);
});

test("the queue adds up to 3 files in parallel, stops waiting ones when storage is full, and retries", async () => {
  const { store } = await load("store.js");
  const { addFiles, retryUploads, dropWaiting } = await load("media-uploads.js");
  const states = () => store.get().media.uploads.map((u) => u.name + ":" + u.state);
  const settle = async () => { for (let i = 0; i < 200 && store.get().media.uploads.some((u) => u.state === "waiting" || u.state === "active"); i++) await new Promise((r) => setTimeout(r, 5)); };
  const job = (name) => ({ path: "/" + name, name, type: "photo", src: "x" });

  answers.push(null, "quota_exceeded", null);
  addFiles([job("a"), job("b"), job("c"), job("d")]);
  assert.deepEqual(states(), ["a:active", "b:active", "c:active", "d:waiting"]);
  await settle();
  assert.deepEqual(states(), ["a:done", "b:failed", "c:done", "d:failed"]);
  assert.deepEqual(added, ["/a", "/b", "/c"], "d is never sent once storage is full");

  retryUploads();
  await settle();
  assert.deepEqual(states(), ["a:done", "b:done", "c:done", "d:done"]);

  addFiles([job("e"), job("f"), job("g"), job("h")]);
  dropWaiting();
  await settle();
  assert.deepEqual(states(), ["e:done", "f:done", "g:done"], "a finished batch gives way, and waiting h never starts");
});
