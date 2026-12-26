"use strict";

// The app's Backend class talking to a real pm (bin/pm, from pnpm
// build:backend) over stdio, on a throwaway vault.
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Backend } = require("../../electron/backend");
const { resolvePmPath } = require("../../electron/paths");
const { sandbox, PASSWORD } = require("../support/sandbox");

const ROOT = path.join(__dirname, "..", "..");
const PM = resolvePmPath({ packaged: false }).path;
// The cheapest key derivation pm allows, so a test takes milliseconds.
const FAST = { profile: "custom", custom: { time: 1, memory: 8, threads: 1, saltLen: 16, nonceLen: 12, cipher: "AES-256-GCM" } };
const SECRET = "s3cret-value-only-in-this-test";

function engine(t, box) {
  const b = new Backend({ command: PM, args: ["desktop", "--vault", box.vault], env: { ...box.env, APM_DESKTOP: "1" }, restarts: 0 });
  b.start();
  t.after(() => b.stop());
  return b;
}

async function newVault(t) {
  const box = sandbox(t);
  const b = engine(t, box);
  await b.call("vault.setup", { password: PASSWORD, name: "Test", spaces: ["Work"], ...FAST });
  return { box, b };
}

const login = (account, extra) => ({ type: "password", f: { account, username: "me@example.com", password: SECRET, ...extra } });
const items = async (b) => (await b.call("vault.snapshot")).items;

test("pm answers with the app's version", async (t) => {
  const box = sandbox(t);
  const hello = await engine(t, box).call("app.hello");
  assert.equal(hello.version, require("../../package.json").version);
  assert.equal(hello.vaultPath, box.vault);
});

test("every engine call the app makes exists in pm", async (t) => {
  const b = engine(t, sandbox(t));
  const methods = new Set();
  for (const dir of ["renderer/src", "electron"]) {
    for (const file of fs.readdirSync(path.join(ROOT, dir), { recursive: true })) {
      if (!/\.jsx?$/.test(file)) continue;
      const text = fs.readFileSync(path.join(ROOT, dir, file), "utf8");
      for (const m of text.matchAll(/\b(?:call|run)\("([a-z]+(?:\.[A-Za-z]+)+)"/g)) methods.add(m[1]);
    }
  }
  assert.ok(methods.size > 80, "found only " + methods.size + " calls");
  const unknown = [];
  await Promise.all([...methods].map((m) => b.call(m, {}, { timeout: 15000 }).catch((err) => { if (err.code === "unsupported") unknown.push(m); })));
  assert.deepEqual(unknown, []);
});

test("a vault survives lock, unlock and a restart", async (t) => {
  const { box, b } = await newVault(t);
  assert.equal((await b.call("vault.status")).unlocked, true);
  const { item } = await b.call("item.add", { ...login("GitHub"), space: "Work" });
  assert.equal(item.space, "Work");

  await b.call("vault.lock");
  await assert.rejects(b.call("vault.snapshot"), { code: "locked" });
  await assert.rejects(b.call("item.add", login("Nope")), { code: "locked" });
  await b.call("vault.unlock", { password: PASSWORD });
  await b.stop();

  const again = engine(t, box);
  await again.call("vault.unlock", { password: PASSWORD });
  const [saved] = await items(again);
  assert.equal(saved.f.account, "GitHub");
  assert.equal(saved.f.password, SECRET);
});

test("a wrong password never opens the vault, and repeats make you wait", async (t) => {
  const { b } = await newVault(t);
  await b.call("vault.lock");
  await assert.rejects(b.call("vault.unlock", { password: "Wrong-Password-1!" }), { code: "wrong_password" });
  const st = await b.call("vault.status");
  assert.equal(st.unlocked, false);
  assert.equal(st.failures, 1);
  let cooldown = null;
  for (let i = 0; i < 10 && !cooldown; i++) await b.call("vault.unlock", { password: "Wrong-Password-1!" }).catch((err) => { if (err.code === "cooldown") cooldown = err; });
  assert.ok(cooldown, "no cooldown after repeated wrong passwords");
  await assert.rejects(b.call("vault.unlock", { password: PASSWORD }), { code: "cooldown" });
});

test("nothing secret is readable on disk", async (t) => {
  const { box, b } = await newVault(t);
  await b.call("item.add", login("Readable-Title-Check"));
  await b.call("vault.lock");
  await b.stop();
  for (const file of fs.readdirSync(box.dir, { recursive: true })) {
    const full = path.join(box.dir, file);
    if (!fs.statSync(full).isFile()) continue;
    const raw = fs.readFileSync(full);
    assert.equal(raw.includes(SECRET), false, file + " holds the item's password");
    assert.equal(raw.includes(PASSWORD), false, file + " holds the master password");
  }
  assert.equal(fs.readFileSync(box.vault).includes("Readable-Title-Check"), false);
  if (process.platform !== "win32") assert.equal(fs.statSync(box.vault).mode & 0o077, 0, "other users can read the vault");
});

test("setup refuses weak passwords and never replaces a vault", async (t) => {
  const box = sandbox(t);
  const b = engine(t, box);
  for (const password of ["", "short1!", "alllowercase1!", "NoDigitsHere!", "NoSymbols123"]) {
    await assert.rejects(b.call("vault.setup", { password, ...FAST }), { code: "invalid" }, JSON.stringify(password));
  }
  assert.equal(fs.existsSync(box.vault), false);
  await b.call("vault.setup", { password: PASSWORD, ...FAST });
  const before = fs.readFileSync(box.vault);
  await assert.rejects(b.call("vault.setup", { password: PASSWORD, ...FAST }), { code: "vault_exists" });
  assert.deepEqual(fs.readFileSync(box.vault), before);
});

test("a damaged vault is reported and left alone", async (t) => {
  const { box, b } = await newVault(t);
  await b.stop();
  const cut = fs.readFileSync(box.vault).subarray(0, -20);
  fs.writeFileSync(box.vault, cut);
  const again = engine(t, box);
  await assert.rejects(again.call("vault.unlock", { password: PASSWORD }), { code: "vault_damaged" });
  assert.equal((await again.call("vault.status")).failures, 0);
  assert.deepEqual(fs.readFileSync(box.vault), cut);
});

test("edit, favorite, trash, restore and delete an item", async (t) => {
  const { b } = await newVault(t);
  const { item } = await b.call("item.add", login("Mail"));
  await assert.rejects(b.call("item.add", login("Mail")), { code: "exists" });
  await b.call("item.update", { id: item.id, f: { ...item.f, password: "changed-1" }, space: "" });
  await b.call("item.favorite", { ids: [item.id], on: true });
  let [it] = await items(b);
  assert.equal(it.f.password, "changed-1");
  assert.equal(it.fav, true);

  await b.call("item.delete", { ids: [it.id] });
  let snap = await b.call("vault.snapshot");
  assert.equal(snap.items.length, 0);
  assert.equal(snap.trash.length, 1);
  await b.call("item.restore", { ids: [snap.trash[0].id] });
  [it] = await items(b);
  assert.equal(it.f.password, "changed-1");

  await b.call("item.delete", { ids: [it.id] });
  await b.call("trash.empty");
  snap = await b.call("vault.snapshot");
  assert.deepEqual([snap.items.length, snap.trash.length], [0, 0]);
});

test("every item type the app offers can be saved and read back", async (t) => {
  const { b } = await newVault(t);
  const { TYPES } = await import("../../renderer/src/lib/types.js");
  const sample = (f) => {
    if (f.kind === "select") return f.options[0];
    if (f.kind === "totp") return "JBSWY3DPEHPK3PXP";
    if (f.kind === "codes") return ["1111-2222", "3333-4444"];
    if (f.kind === "date" || f.kind === "secretDate") return "2030-01-31";
    return "sample";
  };
  // Media and documents take a file, which pm's own tests cover.
  const offered = TYPES.filter((x) => !x.retired && !x.fields.some((f) => f.kind === "file"));
  assert.ok(offered.length > 15, "only " + offered.length + " types");
  for (const type of offered) {
    const f = Object.fromEntries(type.fields.filter((x) => x.required).map((x) => [x.key, sample(x)]));
    f[type.titleKey] = "My " + type.id;
    const { item } = await b.call("item.add", { type: type.id, f }).catch((err) => assert.fail(type.id + ": " + err.message));
    assert.equal(item.type, type.id);
    for (const [k, v] of Object.entries(f)) assert.deepEqual(item.f[k], v, type.id + "." + k);
  }
});

test("one-time codes match RFC 6238", async (t) => {
  const { b } = await newVault(t);
  const key = Buffer.from("12345678901234567890");
  const { item } = await b.call("item.add", login("With 2FA", { totp: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" }));
  const { now, codes } = await b.call("totp.codes", { ids: [item.id] });
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const mac = crypto.createHmac("sha1", key).update(counter).digest();
  const code = (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000;
  assert.equal(codes[0].code, String(code).padStart(6, "0"));
});

test("read-only sessions refuse changes", async (t) => {
  const { b } = await newVault(t);
  await b.call("vault.readonly", { minutes: 5 });
  await assert.rejects(b.call("item.add", login("Nope")), { code: "readonly" });
  assert.equal((await items(b)).length, 0);
});

test("changing the master password locks out the old one", async (t) => {
  const { b } = await newVault(t);
  await b.call("item.add", login("Kept"));
  const next = "Another-Lantern-77!";
  await assert.rejects(b.call("security.changePassword", { current: "Wrong-Password-1!", next }), { code: "wrong_password" });
  await b.call("security.changePassword", { current: PASSWORD, next });
  await b.call("vault.lock");
  await assert.rejects(b.call("vault.unlock", { password: PASSWORD }), { code: "wrong_password" });
  await b.call("vault.unlock", { password: next });
  assert.equal((await items(b))[0].f.password, SECRET);
});

test("an encrypted export moves items to another vault", async (t) => {
  const from = await newVault(t);
  await from.b.call("item.add", login("Moving", { notes: "comma, \"quote\" and\nnew line" }));
  const file = path.join(from.box.dir, "export.json");
  const pass = "Export-Pass-9!";
  await from.b.call("transfer.export", { path: file, format: "apm", password: pass });
  assert.equal(fs.readFileSync(file).includes(SECRET), false);

  const to = await newVault(t);
  const preview = await to.b.call("transfer.preview", { path: file, password: pass });
  await to.b.call("transfer.apply", { token: preview.token });
  const [it] = await items(to.b);
  assert.equal(it.f.password, SECRET);
  assert.equal(it.f.notes, "comma, \"quote\" and\nnew line");
});
