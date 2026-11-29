"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mod = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");
const { Backend } = require("../electron/backend");

const FAKE = path.join(__dirname, "fixtures", "fake-backend.js");
const SRC = path.join(__dirname, "..", "renderer", "src");
const SRC_URL = pathToFileURL(SRC).href + "/";

if (mod.registerHooks) mod.registerHooks({ load: (url, ctx, next) => (url.startsWith(SRC_URL) ? { format: "module", source: fs.readFileSync(fileURLToPath(url)), shortCircuit: true } : next(url, ctx)) });

async function until(fn, label) {
  for (let i = 0; i < 200; i++) {
    const v = fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("timed out waiting for " + label);
}

async function boot() {
  const backend = new Backend({ command: process.execPath, args: [FAKE, "desktop", "--vault", "/tmp/x.dat"], env: Object.assign({}, process.env, { APM_DESKTOP: "1" }), restartDelay: 50 });
  const subs = new Map();
  backend.on("event", (event, data) => (subs.get(event) || []).forEach((cb) => cb(data)));
  globalThis.window = {
    apm: {
      mode: "test",
      call: (method, params) => backend.call(method, params || {}),
      on: (event, cb) => { subs.set(event, (subs.get(event) || []).concat([cb])); return () => {}; },
      app: { info: async () => ({ version: "test" }) }
    }
  };
  globalThis.location = { hash: "" };
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.Audio = class { play() { return Promise.resolve(); } };
  backend.start();
  const store = await import(pathToFileURL(path.join(SRC, "lib", "store.js")).href);
  const { ui } = await import(pathToFileURL(path.join(SRC, "lib", "ui.js")).href);
  await store.A.boot();
  return { backend, S: store.store.get(), A: store.A, ui, store };
}

const emit = (backend, event, data) => backend.call("emit", { event, data });

test("APM Sync: store actions and events", async (t) => {
  const { backend, S, A, ui, store } = await boot();
  const toast = () => ui.get().toast || {};
  try {
    await t.test("signed out: status is read once, nothing shows", async () => {
      await until(() => S.account.status, "account.status");
      assert.equal(S.account.supported, true);
      assert.equal(S.account.status.signedIn, false);
      assert.equal(store.syncView(S.account), null);
    });

    await t.test("a different master password is refused, quietly, with the backend's words", async () => {
      ui.clearToast();
      const r = await A.signIn("other@example.com");
      assert.equal(r.ok, false);
      assert.equal(r.code, "wrong_password");
      assert.equal(r.error, "This account uses a different master password.");
      assert.equal(S.account.status.signedIn, false);
      assert.equal(ui.get().toast, null);
    });

    await t.test("a pm without a sign-in server shows its own message and keeps the page", async () => {
      const r = await A.signUp("noauth@example.com");
      assert.equal(r.ok, false);
      assert.equal(r.code, "unsupported");
      assert.equal(r.error, "APM Sync sign-in is not set up in this build. Set APM_AUTH_URL to your Neon Auth URL.");
      assert.equal(S.account.supported, true);
    });

    await t.test("sign in on a new device leaves it pending with its 4 words", async () => {
      const r = await A.signIn("  maya@example.com ");
      assert.equal(r.ok, true);
      const st = S.account.status;
      assert.equal(st.email, "maya@example.com");
      assert.equal(st.device.status, "pending");
      assert.deepEqual(st.device.words, ["harbor", "velvet", "candle", "orbit"]);
      assert.equal(store.syncView(S.account).state, "pending");
    });

    await t.test("a link payload is sent as payload, a typed code without spaces", async () => {
      let r = await A.linkRedeem("BAD");
      assert.equal(r.ok, false);
      assert.equal(r.error, "That code isn't right. 4 tries left.");
      r = await A.linkRedeem(" K7PM 2QX9 ");
      assert.deepEqual((await backend.call("test.lastRedeem")).params, { code: "K7PM2QX9" });
      const payload = "apm-link:1:bWF5YUBleGFtcGxlLmNvbQ:K7PM2QX9";
      r = await A.linkRedeem(payload);
      assert.equal(r.ok, true);
      assert.deepEqual((await backend.call("test.lastRedeem")).params, { payload });
      assert.equal(S.account.status.device.status, "approved");
      assert.deepEqual(store.parseLink(payload), { payload, email: "maya@example.com", code: "K7PM2QX9" });
      assert.equal(store.parseLink("maya@example.com"), null);
    });

    await t.test("an email code is sent as 6 digits", async () => {
      const r = await A.verifyCode("123 456");
      assert.equal(r.ok, true);
      assert.deepEqual((await backend.call("test.lastRedeem")).params, { code: "123456" });
    });

    await t.test("account.changed and sync.changed update the status and the sidebar view", async () => {
      await emit(backend, "sync.changed", { status: { signedIn: true, email: "maya@example.com", device: { id: "me", status: "approved" }, sync: { enabled: true, state: "syncing" } } });
      await until(() => S.account.status.sync.state === "syncing", "syncing");
      assert.equal(store.syncView(S.account).state, "syncing");
      await emit(backend, "sync.changed", { status: { signedIn: true, email: "maya@example.com", device: { id: "me", status: "approved" }, sync: { enabled: true, state: "error", error: "The server is down.", lastSync: "2030-01-01T00:00:00Z" } } });
      await until(() => S.account.status.sync.state === "error", "error");
      const v = store.syncView(S.account);
      assert.equal(v.error, "The server is down.");
      assert.equal(v.lastSync, Date.parse("2030-01-01T00:00:00Z"));
      await emit(backend, "account.changed", { status: { signedIn: true, email: "maya@example.com", device: { id: "me", status: "approved" }, sync: { enabled: false, state: "nonsense" } } });
      await until(() => S.account.status.sync.state === "off", "off");
      assert.equal(store.syncView(S.account).state, "off");
    });

    await t.test("device.pending queues one prompt per device and ignores this device", async () => {
      const pixel = { id: "px", name: "Maya’s Pixel", platform: "android", status: "pending", words: ["ember", "falcon", "maple", "orbit"], createdAt: "2030-01-01T00:00:00Z" };
      await backend.call("test.addDevice", pixel);
      await emit(backend, "device.pending", { device: pixel });
      await emit(backend, "device.pending", { device: pixel });
      await emit(backend, "device.pending", { device: { id: "me", name: "MacBook Pro", status: "pending" } });
      await until(() => S.account.prompts.length === 1, "prompt");
      await new Promise((r) => setTimeout(r, 30));
      assert.equal(S.account.prompts.length, 1);
      assert.equal(S.account.prompts[0].createdAt, Date.parse("2030-01-01T00:00:00Z"));
      const r = await A.deviceApprove("px");
      assert.equal(r.ok, true);
      assert.equal(S.account.prompts.length, 0);
      assert.equal(toast().title, "Approved Maya’s Pixel");
    });

    await t.test("a request decided elsewhere drops its prompt", async () => {
      await emit(backend, "device.pending", { device: { id: "gone", name: "Old phone", platform: "ios", status: "pending" } });
      await until(() => S.account.prompts.length === 1, "prompt");
      const r = await A.deviceDeny("gone");
      assert.equal(r.ok, false);
      assert.equal(r.code, "not_found");
      assert.equal(S.account.prompts.length, 0);
    });

    await t.test("a closed prompt is not a denial: it waits in the sidebar and comes back", async () => {
      const tab = { id: "tab", name: "Maya’s Tab", platform: "android", status: "pending", words: ["one", "two", "three", "four"] };
      await backend.call("test.addDevice", tab);
      await emit(backend, "device.pending", { device: tab, locked: false });
      await until(() => S.account.prompts.length === 1, "prompt");
      A.dismissPrompt("tab");
      assert.equal(S.account.prompts.length, 0);
      await A.devicesList();
      // Still waiting, so the list doesn't bring the closed prompt back...
      assert.equal(S.account.prompts.length, 0);
      assert.deepEqual(store.pendingRequests(S.account).map((d) => d.id), ["tab"]);
      // ...and a catch-up event for it stays quiet too.
      await emit(backend, "device.pending", { device: tab });
      await new Promise((r) => setTimeout(r, 30));
      assert.equal(S.account.prompts.length, 0);
      // The sidebar line (or a tapped notification) opens it again.
      await A.reviewPending();
      assert.deepEqual(S.account.prompts.map((d) => d.id), ["tab"]);
      await A.deviceDeny("tab");
      assert.equal(S.account.prompts.length, 0);
      await until(() => store.pendingRequests(S.account).length === 0, "list refresh");
    });

    await t.test("requests missed while away join the queue from the device list, in order", async () => {
      await backend.call("test.addDevice", { id: "w1", name: "Work PC", platform: "windows", status: "pending", words: ["a", "b", "c", "d"] });
      await backend.call("test.addDevice", { id: "w2", name: "Old Mac", platform: "macos", status: "pending", words: ["e", "f", "g", "h"] });
      await A.devicesList();
      assert.deepEqual(S.account.prompts.map((d) => d.id), ["w1", "w2"]);
      // Approved on another device: device.decided drops it here.
      await backend.call("devices.approve", { id: "w1" });
      await emit(backend, "device.decided", { id: "w1", status: "approved" });
      await until(() => S.account.prompts.length === 1, "decided");
      assert.equal(S.account.prompts[0].id, "w2");
      await A.deviceApprove("w2");
      assert.equal(S.account.prompts.length, 0);
    });

    await t.test("the notification text names the device and never the words", () => {
      const n = store.signInNotice({ name: "Pixel 9", platform: "android", words: ["ember", "falcon", "maple", "orbit"] }, false);
      assert.equal(n.title, "New sign-in request");
      assert.equal(n.body, "Pixel 9 (Android) wants to sync with your APM account.");
      assert.match(store.signInNotice({ name: "Pixel 9", platform: "android" }, true).body, /Unlock APM to review it\.$/);
      assert.doesNotMatch(JSON.stringify(n), /ember|falcon/);
    });

    await t.test("keys.changed asks for the new master password until it is accepted", async () => {
      await emit(backend, "keys.changed", { version: 2 });
      await until(() => S.account.keysChanged, "keys.changed");
      assert.equal(store.syncView(S.account).state, "password");
      let r = await A.updatePassword("bad");
      assert.equal(r.ok, false);
      assert.equal(r.error, "That isn't the new master password. Try again.");
      assert.equal(S.account.keysChanged, true);
      r = await A.updatePassword("new password");
      assert.equal(r.ok, true);
      assert.equal(S.account.keysChanged, false);
    });

    await t.test("link.create gives the payload, the code and the expiry in ms", async () => {
      const r = await A.linkCreate();
      assert.equal(r.ok, true);
      assert.equal(r.payload, "apm-link:1:bWF5YUBleGFtcGxlLmNvbQ:K7PM2QX9");
      assert.equal(r.code, "K7PM2QX9");
      assert.equal(r.expiresAt, 1893456600000);
    });

    await t.test("being signed out from elsewhere says so; signing out yourself says the vault stays", async () => {
      await emit(backend, "device.pending", { device: { id: "x", name: "Tablet", status: "pending" } });
      await until(() => S.account.prompts.length === 1, "prompt");
      await emit(backend, "account.changed", { status: { signedIn: false, sync: { enabled: false, state: "off" } } });
      await until(() => !S.account.status.signedIn, "revoked");
      assert.equal(S.account.prompts.length, 0);
      assert.equal(toast().title, "Signed out of your APM account");
      assert.match(toast().description, /removed from the account/);
      await A.signIn("maya@example.com");
      const r = await A.signOut();
      assert.equal(r.ok, true);
      assert.equal(S.account.status.signedIn, false);
      assert.equal(toast().description, "The vault on this device stays.");
    });

    await t.test("sign-up waits for the 6-digit email code; resend is rate limited", async () => {
      let r = await A.signUp("maya@example.com");
      assert.equal(r.ok, true);
      assert.equal(S.account.status.needsEmailVerification, true);
      assert.equal(store.syncView(S.account).word, "Verify your email");
      r = await A.verifyEmail("654321");
      assert.equal(r.ok, false);
      assert.equal(r.error, "That code isn't right.");
      assert.equal(S.account.status.needsEmailVerification, true);
      r = await A.resendVerification();
      assert.equal(r.ok, true);
      r = await A.resendVerification();
      assert.equal(r.ok, false);
      assert.equal(r.retryAfter, 42);
      r = await A.verifyEmail("123 456");
      assert.equal(r.ok, true);
      assert.equal(S.account.status.needsEmailVerification, false);
      assert.equal(S.account.status.sync.lastSync, 1893456000000);
    });

    await t.test("keysChanged in the status asks for the password even without the event", async () => {
      await backend.call("test.keysFlag");
      await A.accountStatus();
      assert.equal(S.account.keysChanged, true);
      assert.equal(store.syncView(S.account).state, "password");
      await A.updatePassword("new password");
      assert.equal(S.account.keysChanged, false);
    });

    await t.test("a locked status keeps what is known and isn't a sign-out", async () => {
      ui.clearToast();
      await emit(backend, "account.changed", { status: { signedIn: false, locked: true, sync: { enabled: false, state: "off" } } });
      await until(() => S.account.locked, "locked");
      assert.equal(S.account.status.signedIn, true);
      assert.equal(ui.get().toast, null);
      await A.accountStatus();
      assert.equal(S.account.locked, false);
    });

    await t.test("signInNew applies the snapshot it returns and enters the vault", async () => {
      await A.signOut();
      const r = await A.signInNew("maya@example.com", "Correct-Horse-9!");
      assert.equal(r.ok, true);
      assert.equal(S.disk.meta.name, "Fake vault");
      assert.equal(await A.finishSignInNew(), true);
      assert.equal(S.session.unlocked, true);
      assert.equal(S.account.status.device.status, "approved");
    });

    await t.test("profile: name and photo go to pm, null removes the photo", async () => {
      await A.signIn("maya@example.com");
      assert.deepEqual(S.account.status.profile, { name: "", image: null });
      const photo = "data:image/jpeg;base64,/9j/4AAQ";
      let r = await A.updateProfile({ name: "  Maya Lee ", image: photo });
      assert.equal(r.ok, true);
      assert.deepEqual(await backend.call("test.lastProfile"), { name: "Maya Lee", image: photo });
      assert.deepEqual(S.account.status.profile, { name: "Maya Lee", image: photo });
      r = await A.updateProfile({ image: null });
      assert.deepEqual(await backend.call("test.lastProfile"), { image: null });
      assert.equal(S.account.status.profile.image, null);
      assert.equal(store.normAccount({ signedIn: true, profile: { image: "javascript:alert(1)" } }).profile.image, null);
    });

    await t.test("sync progress is read only while syncing; total 0 stays unknown", async () => {
      const base = { signedIn: true, email: "maya@example.com", device: { id: "me", status: "approved" } };
      await emit(backend, "sync.changed", { status: Object.assign({}, base, { sync: { enabled: true, state: "syncing", progress: { phase: "pull", done: 120, total: 480 } } }) });
      await until(() => S.account.status.sync.state === "syncing" && S.account.status.sync.progress, "progress");
      assert.deepEqual(store.syncView(S.account).progress, { phase: "pull", done: 120, total: 480 });
      await emit(backend, "sync.changed", { status: Object.assign({}, base, { sync: { enabled: true, state: "syncing", progress: { phase: "push", done: 9, total: 3 } } }) });
      await until(() => S.account.status.sync.progress.phase === "push", "push");
      assert.deepEqual(S.account.status.sync.progress, { phase: "push", done: 3, total: 3 });
      await emit(backend, "sync.changed", { status: Object.assign({}, base, { sync: { enabled: true, state: "syncing", progress: { phase: "pull", done: 5, total: 0 } } }) });
      await until(() => S.account.status.sync.progress.total === 0, "unknown");
      assert.equal(S.account.status.sync.progress.done, 5);
      await emit(backend, "sync.changed", { status: Object.assign({}, base, { sync: { enabled: true, state: "idle", progress: { phase: "pull", done: 1, total: 2 } } }) });
      await until(() => S.account.status.sync.state === "idle", "idle");
      assert.equal(store.syncView(S.account).progress, null);
    });

    await t.test("an older pm without APM Sync is reported, not thrown", async () => {
      const r = await A.syncNow();
      assert.equal(r.ok, false);
      assert.equal(S.account.supported, false);
      assert.match(r.error, /doesn't have APM Sync yet/);
    });

    await t.test("normalizers accept seconds, ms, RFC 3339 and word strings", () => {
      assert.equal(store.parseTime(1893456000), 1893456000000);
      assert.equal(store.parseTime(1893456000000), 1893456000000);
      assert.equal(store.parseTime("2030-01-01T00:00:00Z"), 1893456000000);
      assert.equal(store.parseTime("nope"), 0);
      assert.deepEqual(store.normDevice({ id: 7, words: "a b  c,d", status: "weird" }), { id: "7", name: "", platform: "", status: "approved", words: ["a", "b", "c", "d"], createdAt: 0, lastSeen: 0 });
    });
  } finally {
    await backend.stop();
  }
});

test("avatar resize: centred square crop and the 200 KB budget", async () => {
  const img = await import(pathToFileURL(path.join(SRC, "lib", "image.js")).href);
  assert.deepEqual(img.coverCrop(400, 300), { sx: 50, sy: 0, side: 300 });
  assert.deepEqual(img.coverCrop(300, 500), { sx: 0, sy: 100, side: 300 });
  assert.equal(img.dataUrlBytes("data:image/jpeg;base64,QUJD"), 3);
  assert.equal(img.dataUrlBytes("data:image/jpeg;base64,QUI="), 2);
  assert.equal(img.AVATAR_SIZE, 256);
  assert.equal(img.AVATAR_MAX_BYTES, 204800);
});
