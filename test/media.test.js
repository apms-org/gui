"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const mod = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");
const media = require("../electron/media");

const SRC = path.join(__dirname, "..", "renderer", "src");
const SRC_URL = pathToFileURL(SRC).href + "/";
if (mod.registerHooks) mod.registerHooks({ load: (url, ctx, next) => (url.startsWith(SRC_URL) ? { format: "module", source: fs.readFileSync(fileURLToPath(url)), shortCircuit: true } : next(url, ctx)) });

// A pm stand-in for media.read over a buffer, recording each call.
function reader(buf, mime) {
  const calls = [];
  const read = async (p) => {
    calls.push(p);
    if (p.id === "locked") throw Object.assign(new Error("This file has its own password."), { code: "file_locked" });
    assert.ok(p.length <= 8 * 1024 * 1024, "slices stay within media.read's 8 MiB");
    return { data: buf.subarray(p.offset, p.offset + p.length).toString("base64"), total: buf.length, mime };
  };
  return { read, calls };
}
const body = async (res) => Buffer.from(await res.arrayBuffer());

test("apm-media Range parsing", () => {
  assert.equal(media.parseRange(null, 100), null);
  assert.deepEqual(media.parseRange("bytes=0-", 100), { start: 0, end: 99 });
  assert.deepEqual(media.parseRange("bytes=10-19", 100), { start: 10, end: 19 });
  assert.deepEqual(media.parseRange("bytes=90-500", 100), { start: 90, end: 99 });
  assert.deepEqual(media.parseRange("bytes=-10", 100), { start: 90, end: 99 });
  assert.equal(media.parseRange("bytes=100-", 100), false);
  assert.equal(media.parseRange("bytes=5-2", 100), false);
  assert.equal(media.parseRange("bytes=0-1,5-6", 100), null);
});

test("apm-media streams a Vault file from media.read", async (t) => {
  const big = Buffer.alloc(media.SLICE * 2 + 123);
  for (let i = 0; i < big.length; i++) big[i] = i % 251;

  await t.test("no Range: 200 with the whole file, read in slices", async () => {
    const { read, calls } = reader(big, "video/mp4");
    const res = await media.itemResponse({ read, id: "v", range: null, origin: "app://bundle" });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "video/mp4");
    assert.equal(res.headers.get("accept-ranges"), "bytes");
    assert.equal(res.headers.get("content-length"), String(big.length));
    assert.equal(res.headers.get("access-control-allow-origin"), "app://bundle");
    assert.ok((await body(res)).equals(big));
    assert.deepEqual(calls.map((c) => c.offset), [0, media.SLICE, media.SLICE * 2]);
  });

  await t.test("read-ahead starts the next slice before the reader pulls it", async () => {
    const offsets = [];
    const read = async (p) => {
      offsets.push(p.offset);
      return { data: big.subarray(p.offset, p.offset + p.length).toString("base64"), total: big.length, mime: "video/mp4" };
    };
    const res = await media.itemResponse({ read, id: "v", range: null });
    const rd = res.body.getReader();
    const first = await rd.read();
    assert.equal(first.value.byteLength, media.SLICE);
    assert.deepEqual(offsets, [0, media.SLICE], "slice 1 should already be in flight after slice 0 is delivered");
    await rd.cancel();
    assert.deepEqual(offsets, [0, media.SLICE], "cancel stops further read-ahead");
  });

  await t.test("a Range answers 206 with Content-Range and only the bytes asked for", async () => {
    const { read, calls } = reader(big, "video/mp4");
    const res = await media.itemResponse({ read, id: "v", range: "bytes=" + (media.SLICE + 5) + "-" + (media.SLICE + 14) });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get("content-range"), "bytes " + (media.SLICE + 5) + "-" + (media.SLICE + 14) + "/" + big.length);
    assert.ok((await body(res)).equals(big.subarray(media.SLICE + 5, media.SLICE + 15)));
    assert.equal(calls.length, 1, "the first slice already holds the range");
  });

  await t.test("past the end is 416", async () => {
    const res = await media.itemResponse({ read: reader(Buffer.from("abc"), "image/png").read, id: "p", range: "bytes=10-" });
    assert.equal(res.status, 416);
    assert.equal(res.headers.get("content-range"), "bytes */3");
  });

  await t.test("pm's errors become HTTP statuses", async () => {
    const res = await media.itemResponse({ read: reader(big, "image/png").read, id: "locked", range: null });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get("x-apm-error"), "file_locked");
  });

  await t.test("the handler serves item/<id> and only picked files the dialog approved", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apm-media-test-"));
    const file = path.join(dir, "clip.mp4");
    fs.writeFileSync(file, Buffer.from("0123456789"));
    const h = media.handler({ read: reader(Buffer.from("hello"), "image/png").read, canRead: (p) => p === file, origin: "app://bundle" });
    const req = (url, range) => ({ url, headers: { get: (k) => (k === "range" ? range || null : null) } });
    assert.equal(await (await h(req("apm-media://item/abc"))).text(), "hello");
    const part = await h(req("apm-media://picked/?path=" + encodeURIComponent(file), "bytes=2-4"));
    assert.equal(part.status, 206);
    assert.equal(part.headers.get("content-type"), "video/mp4");
    assert.equal(await part.text(), "234");
    assert.equal((await h(req("apm-media://picked/?path=" + encodeURIComponent("/etc/hosts")))).status, 403);
    assert.equal((await h(req("apm-media://nope/x"))).status, 404);
  });
});

test("Vault store: media.list and the account's storage", async (t) => {
  globalThis.window = { apm: { mode: "test", call: async () => ({}), on: () => () => {}, app: { info: async () => ({}) } } };
  globalThis.location = { hash: "" };
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  const { normMedia, normAccount } = await import(pathToFileURL(path.join(SRC, "lib", "store.js")).href);

  await t.test("a closed gate lists nothing and stays closed", () => {
    const m = normMedia({ items: [], storage: "cloud", usage: { used: 10, quota: 500 }, lock: { mode: "master", open: false } });
    assert.deepEqual(m.lock, { mode: "master", open: false });
    assert.deepEqual(m.usage, { used: 10, quota: 500 });
    assert.equal(m.storage, "cloud");
  });

  await t.test("items: newest first, unknown types are photos, only data: thumbnails", () => {
    const m = normMedia({ items: [
      { id: "a", type: "video", name: "Clip", size: "42", addedAt: "2026-01-01T00:00:00Z", thumb: "data:image/jpeg;base64,AA" },
      { id: "b", type: "weird", fileName: "x.png", addedAt: "2026-02-01T00:00:00Z", thumb: "https://evil.example/x.png", locked: true },
      { name: "no id" }
    ], lock: { mode: "none" } });
    assert.deepEqual(m.items.map((x) => x.id), ["b", "a"]);
    assert.equal(m.items[0].type, "photo");
    assert.equal(m.items[0].name, "x.png");
    assert.equal(m.items[0].thumb, null);
    assert.equal(m.items[1].size, 42);
    assert.equal(m.lock.open, true, "no lock is always open");
    assert.equal(m.usage, null);
  });

  await t.test("account storage: cloud, local, and an older pm's cloudOnly", () => {
    assert.equal(normAccount({ signedIn: true, storage: "cloud", offlineCopy: true }).storage, "cloud");
    assert.equal(normAccount({ signedIn: true, cloudOnly: true }).storage, "cloud");
    assert.equal(normAccount({ signedIn: false }).storage, "local");
    assert.equal(normAccount({ convertedNotice: "Moved." }).convertedNotice, "Moved.");
    assert.equal(normAccount({}).convertedNotice, null);
  });
});
