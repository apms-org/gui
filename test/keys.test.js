"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mod = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");
const { menuTemplate, menuKeys: cleanMenuKeys } = require("../electron/menu");

const SRC = path.join(__dirname, "..", "renderer", "src");
const SRC_URL = pathToFileURL(SRC).href + "/";
if (mod.registerHooks) mod.registerHooks({ load: (url, ctx, next) => (url.startsWith(SRC_URL) ? { format: "module", source: fs.readFileSync(fileURLToPath(url)), shortCircuit: true } : next(url, ctx)) });

const load = () => import(pathToFileURL(path.join(SRC, "lib", "keys.js")).href);
// A keydown as the browser sends it. key is what the layout types, code the physical key.
const ev = (key, o = {}) => Object.assign({ key, code: o.code || (/^[a-z]$/i.test(key) ? "Key" + key.toUpperCase() : /^\d$/.test(key) ? "Digit" + key : ""), metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }, o);
const cmd = (key, o) => ev(key, Object.assign({ metaKey: true }, o));

test("defaults: every command has a unique id and a known group, and no two default combos clash", async () => {
  const K = await load();
  const ids = new Set();
  const seen = new Map();
  for (const c of K.COMMANDS) {
    assert.ok(!ids.has(c.id), "duplicate id " + c.id);
    ids.add(c.id);
    assert.ok(K.GROUPS.includes(c.group), c.id + " has an unknown group");
    if (!c.fixed) assert.equal(typeof c.keys, "string", c.id + " needs default keys");
    for (const combo of K.combos(c.id, {})) {
      // Escape is shared on purpose: list, editing and Watchtower never run at once.
      if (combo === "Escape") continue;
      assert.ok(!seen.has(combo), combo + " is on both " + seen.get(combo) + " and " + c.id);
      seen.set(combo, c.id);
    }
  }
});

test("defaults: matching and labels", async () => {
  const K = await load();
  assert.equal(K.eventCombo(cmd("k")), "Mod+K");
  assert.equal(K.eventCombo(ev("k", { ctrlKey: true }), false), "Mod+K", "off macOS Ctrl is Mod, as before");
  assert.equal(K.eventCombo(ev("Shift", { shiftKey: true })), null, "a lone modifier is not a combo");
  assert.ok(K.matches(cmd("N", { shiftKey: true }), "space-new", {}));
  assert.ok(!K.matches(cmd("n", { shiftKey: true }), "new-item", {}));
  // Option+1 types ¡ on a Mac; the physical key still reads as 1.
  assert.equal(K.rangeIndex(cmd("¡", { altKey: true, code: "Digit1" }), "view", {}), 0);
  assert.equal(K.rangeIndex(cmd("3"), "filter", {}), 2);
  assert.equal(K.rangeIndex(cmd("3", { altKey: true }), "filter", {}), -1);
  assert.deepEqual(K.kbd("copy-password", {}, true), ["⇧", "⌘", "C"]);
  assert.deepEqual(K.kbd("copy-password", {}, false), ["Ctrl", "Shift", "C"]);
  assert.deepEqual(K.kbd("delete", {}, true), ["⌘", "⌫"]);
  assert.deepEqual(K.kbdAt("view", 1, {}, true), ["⌥", "⌘", "2"]);
  assert.equal(K.comboText("Mod+Q", true), "⌘Q");
  assert.equal(K.comboText("Mod+Q", false), "Ctrl+Q");
});

test("override: a custom binding replaces the default everywhere", async () => {
  const K = await load();
  const keys = K.assign({}, "new-item", "Mod+J");
  assert.deepEqual(keys, { "new-item": "Mod+J" });
  assert.ok(K.matches(cmd("j"), "new-item", keys));
  assert.ok(!K.matches(cmd("n"), "new-item", keys), "the old keys stop working");
  assert.deepEqual(K.kbd("new-item", keys, true), ["⌘", "J"]);
  assert.ok(K.isChanged("new-item", keys));
  assert.deepEqual(K.assign(keys, "new-item", "Mod+N"), {}, "setting the default again drops the override");
  assert.deepEqual(K.reset(keys, "new-item"), {});
  const cleared = K.assign({}, "lock", null);
  assert.equal(K.kbd("lock", cleared), null);
  assert.ok(!K.matches(cmd("l"), "lock", cleared));
  // A range keeps its numbers and takes the new modifiers.
  const ranged = K.assign({}, "view", "Mod+Shift");
  assert.equal(K.rangeIndex(cmd("!", { shiftKey: true, code: "Digit2" }), "view", ranged), 1);
  // Fixed commands ignore overrides.
  assert.equal(K.binding("undo", { undo: "Mod+U" }), "Mod+Z");
});

test("check: recording rules", async () => {
  const K = await load();
  assert.deepEqual(K.check("new-item", cmd("j"), {}), { combo: "Mod+J" });
  assert.ok(K.check("new-item", ev("Meta", { metaKey: true }), {}).pending);
  assert.match(K.check("new-item", ev("j"), {}).error, /A key on its own/);
  assert.match(K.check("new-item", ev("J", { shiftKey: true }), {}).error, /A key on its own/, "Shift alone is still typing");
  assert.deepEqual(K.check("new-item", ev("F5", { code: "F5" }), {}), { combo: "F5" }, "function keys need no modifier");
  assert.deepEqual(K.check("view", cmd("4", { shiftKey: true, key: "$", code: "Digit4" }), {}), { combo: "Mod+Shift" });
  assert.match(K.check("view", cmd("k"), {}).error, /with a number/);
});

test("clash detection: offers to take the shortcut, or refuses a fixed one", async () => {
  const K = await load();
  const r = K.check("new-item", cmd("l"), {});
  assert.equal(r.combo, "Mod+L");
  assert.equal(r.clash.id, "lock");
  assert.equal(r.hit, "Mod+L");
  const swapped = K.assign({}, "new-item", r.combo, r.clash.id);
  assert.deepEqual(swapped, { "new-item": "Mod+L", lock: null });
  assert.ok(K.matches(cmd("l"), "new-item", swapped));
  assert.ok(!K.matches(cmd("l"), "lock", swapped));
  // Ranges clash per number.
  assert.equal(K.check("lock", cmd("3"), {}).clash.id, "filter");
  assert.equal(K.check("filter", cmd("1", { altKey: true }), {}).clash.id, "view");
  // Once lock gives up ⌘L, nothing clashes there any more.
  assert.deepEqual(K.check("edit", cmd("l"), { lock: null }), { combo: "Mod+L" });
  assert.match(K.check("new-item", cmd("a"), {}).error, /used by Select all, which cannot be changed/);
});

test("reserved keys cannot be assigned, and say why", async () => {
  const K = await load();
  for (const [combo, key] of [["Mod+Q", "q"], ["Mod+W", "w"], ["Mod+H", "h"], ["Mod+M", "m"], ["Mod+C", "c"], ["Mod+V", "v"], ["Mod+X", "x"], ["Mod+Z", "z"]]) {
    const r = K.check("lock", cmd(key), {});
    assert.ok(r.error, combo + " should be refused");
    assert.match(r.error, /is reserved: /);
    assert.equal(K.reservedReason(combo) !== null, true);
  }
  assert.match(K.check("lock", cmd("q"), {}, true).error, /^⌘Q is reserved: it quits APM\.$/);
  assert.match(K.check("lock", cmd(" ", { code: "Space" }), {}).error, /reserved/);
  assert.match(K.check("lock", cmd("Tab", { code: "Tab" }), {}).error, /reserved/);
  assert.match(K.check("lock", cmd("0", { code: "Digit0" }), {}).error, /reserved: it resets the zoom/);
  assert.match(K.check("lock", cmd("¬", { altKey: true, code: "KeyH" }), {}).error, /reserved: it hides other apps/, "Option letters read by the physical key");
});

test("macOS: Control is its own modifier, apart from Command", async () => {
  const K = await load();
  const ctrl = (key, o) => ev(key, Object.assign({ ctrlKey: true }, o));
  assert.equal(K.eventCombo(ctrl("k"), true), "Ctrl+K");
  assert.equal(K.eventCombo(cmd("k"), true), "Mod+K");
  assert.equal(K.eventCombo(cmd("k", { ctrlKey: true }), true), "Mod+Ctrl+K");
  // Control+letter can arrive as a control character; the physical key names it.
  assert.equal(K.eventCombo(ctrl("\u000b", { code: "KeyK" }), true), "Ctrl+K");
  assert.ok(K.matches(cmd("k"), "search", {}, true));
  assert.ok(!K.matches(ctrl("k"), "search", {}, true), "⌃K is not ⌘K on a Mac");
  assert.ok(K.matches(ctrl("k"), "search", {}, false), "Ctrl+K is the shortcut off macOS");
  // Recording keeps them apart, and they do not clash.
  assert.deepEqual(K.check("lock", ctrl("k"), {}, true), { combo: "Ctrl+K" });
  assert.equal(K.check("lock", ctrl("k"), {}, false).clash.id, "search");
  const keys = K.assign({}, "lock", "Ctrl+L");
  assert.ok(K.matches(ctrl("l"), "lock", keys, true));
  assert.ok(!K.matches(cmd("l"), "lock", keys, true));
  assert.deepEqual(K.check("new-item", cmd("l"), keys, true), { combo: "Mod+L" }, "⌘L is free once lock moved to ⌃L");
  assert.equal(K.check("view", ctrl("2"), {}, true).combo, "Ctrl", "a range can use ⌃ alone");
  assert.equal(K.rangeIndex(ctrl("2"), "view", { view: "Ctrl" }, true), 1);
  assert.match(K.check("lock", ctrl(" ", { code: "Space" }), {}, true).error, /reserved: it switches input sources/);
  assert.match(K.check("lock", cmd("f", { ctrlKey: true }), {}, true).error, /reserved: it enters full screen/);
  assert.match(K.check("lock", ev("j", { shiftKey: true }), {}, true).error, /^Add ⌘, ⌃ or ⌥\./);
  assert.match(K.check("lock", ev("j", { shiftKey: true }), {}, false).error, /^Add Ctrl or Alt\./);
  // Keycaps and text: ⌃ comes first, as macOS writes it.
  assert.deepEqual(K.chips("Mod+Ctrl+Alt+Shift+K", true), ["⌃", "⌥", "⇧", "⌘", "K"]);
  assert.equal(K.comboText("Ctrl+L", true), "⌃L");
  // The app menu: ⌘ stays CmdOrCtrl, ⌃ becomes Ctrl.
  assert.equal(K.accelerator("Ctrl+L"), "Ctrl+L");
  assert.equal(K.accelerator("Mod+Ctrl+Shift+L"), "CmdOrCtrl+Ctrl+Shift+L");
  assert.deepEqual(K.menuKeys(K.assign(keys, "view", "Ctrl+Alt"))["view-watchtower"], "Ctrl+Alt+3");
  assert.deepEqual(cleanMenuKeys({ lock: "Ctrl+L", find: "CmdOrCtrl+Ctrl+F" }), { lock: "Ctrl+L", find: "CmdOrCtrl+Ctrl+F" });
  const mac = menuTemplate({ platform: "darwin", state: { locked: false, hasSelection: true, keys: cleanMenuKeys(K.menuKeys(keys)) }, packaged: true, action: () => {}, openExternal: () => {} });
  const lock = mac[0].submenu.find((i) => i.action === "lock");
  assert.equal(lock.accelerator, "Ctrl+L");
});

test("migration: bindings saved before Ctrl existed keep meaning ⌘ on macOS", async () => {
  const K = await load();
  // Old prefs only ever held Mod (⌘ on a Mac, Ctrl elsewhere).
  const old = { "new-item": "Mod+J", view: "Mod+Shift", lock: null };
  const mac = K.clean(old, true);
  assert.deepEqual(mac, old, "loaded unchanged");
  assert.ok(K.matches(cmd("j"), "new-item", mac, true));
  assert.ok(!K.matches(ev("j", { ctrlKey: true }), "new-item", mac, true));
  assert.equal(K.rangeIndex(cmd("!", { shiftKey: true, code: "Digit1" }), "view", mac, true), 0);
  assert.deepEqual(K.kbd("new-item", mac, true), ["⌘", "J"]);
  const other = K.clean(old, false);
  assert.deepEqual(other, old);
  assert.ok(K.matches(ev("j", { ctrlKey: true }), "new-item", other, false));
  // A Mac binding with ⌃ seen off macOS folds into Ctrl there.
  assert.deepEqual(K.clean({ lock: "Ctrl+L", find: "Mod+Ctrl+F", edit: "Shift+Ctrl+Mod+E" }, false), { lock: "Mod+L", find: "Mod+F", edit: "Mod+Shift+E" });
  assert.deepEqual(K.clean({ edit: "Shift+Ctrl+Mod+E" }, true), { edit: "Mod+Ctrl+Shift+E" }, "and is put in order on a Mac");
});

test("clean drops unknown ids, fixed commands and bad values", async () => {
  const K = await load();
  assert.deepEqual(K.clean({ lock: "Mod+J", undo: "Mod+U", nope: "Mod+P", edit: 5, find: null }), { lock: "Mod+J", find: null });
  assert.deepEqual(K.clean(null), {});
  assert.deepEqual(K.clean("x"), {});
});

test("menu: custom shortcuts reach the app menu", async () => {
  const K = await load();
  const keys = K.assign(K.assign(K.assign({}, "new-item", "Mod+J"), "lock", null), "view", "Mod+Shift");
  const mk = K.menuKeys(keys);
  assert.deepEqual(mk, { "new-item": "CmdOrCtrl+J", lock: null, "view-vault": "CmdOrCtrl+Shift+1", "view-authenticator": "CmdOrCtrl+Shift+2", "view-watchtower": "CmdOrCtrl+Shift+3", "view-history": "CmdOrCtrl+Shift+4" });
  assert.deepEqual(cleanMenuKeys(Object.assign({ "bad name": "x", find: "rm -rf /" }, mk)), mk, "main drops anything that is not an accelerator");
  const flat = (items, out = []) => { for (const i of items) { out.push(i); if (Array.isArray(i.submenu)) flat(i.submenu, out); } return out; };
  for (const platform of ["darwin", "win32"]) {
    const items = flat(menuTemplate({ platform, state: { locked: false, hasSelection: true, keys: cleanMenuKeys(mk) }, packaged: true, action: () => {}, openExternal: () => {} }));
    const by = (a) => items.find((i) => i.action === a);
    assert.equal(by("new-item").accelerator, "CmdOrCtrl+J");
    assert.equal(by("lock").accelerator, undefined);
    assert.equal(by("view-history").accelerator, "CmdOrCtrl+Shift+4");
    assert.equal(by("settings").accelerator, "CmdOrCtrl+,");
    if (platform === "win32") assert.equal(by("new-item").registerAccelerator, false);
    else assert.notEqual(by("new-item").registerAccelerator, false);
  }
});

test("persistence: custom shortcuts are saved in the app prefs and read back", async () => {
  const saved = {};
  globalThis.window = { apm: { mode: "test", call: async () => ({}), on: () => () => {}, app: { info: async () => ({}) } } };
  globalThis.location = { hash: "" };
  globalThis.localStorage = { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); } };
  const K = await load();
  const first = await import(pathToFileURL(path.join(SRC, "lib", "store.js")).href + "?a");
  assert.deepEqual(first.store.get().prefs.keys, {}, "no custom shortcuts by default");
  first.store.savePrefs({ keys: K.assign({}, "lock", "Mod+J") });
  assert.deepEqual(JSON.parse(saved["apm-desktop-prefs-v1"]).keys, { lock: "Mod+J" });
  // A later launch reads them back, dropping anything it does not know.
  const stored = JSON.parse(saved["apm-desktop-prefs-v1"]);
  stored.keys.ghost = "Mod+P";
  saved["apm-desktop-prefs-v1"] = JSON.stringify(stored);
  const second = await import(pathToFileURL(path.join(SRC, "lib", "store.js")).href + "?b");
  assert.deepEqual(second.store.get().prefs.keys, { lock: "Mod+J" });
  assert.equal(second.store.get().prefs.theme, "system", "other prefs keep their defaults");
});
