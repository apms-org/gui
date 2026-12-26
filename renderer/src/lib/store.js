import U from "./util.js";
import { ui } from "./ui.js";
import { titleOf } from "./types.js";
import { clean as cleanKeys } from "./keys.js";
import { thumbRatio } from "./media.js";

const api = window.apm;
const PREFS = "apm-desktop-prefs-v1";
const listeners = new Set();
const read = (k) => { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

const DEFAULT_PREFS = { theme: "system", customThemes: [], sidebar: true, density: "comfortable", space: "all", sort: "recent", view: "vault", lastItem: null, showCli: true, receipts: true, vaults: {}, keys: {} };
const DEFAULT_SETTINGS = { sessionTimeout: "60", inactivity: "15", lockOnSleep: true, copyOnClick: true, confirmDelete: true, showTypeIcons: true, openOnLaunch: "all", siteIcons: "on" };

const freshMedia = () => ({ supported: null, loaded: false, items: [], storage: "local", usage: null, lock: { mode: "none", open: true }, progress: null, progressById: {}, uploads: [], error: "" });
const freshSession = () => ({ unlocked: false, readonly: false, readonlyUntil: 0, unlockedAt: 0, lastActive: Date.now(), lockedAt: 0, lockReason: "" });

const SAVED_PREFS = read(PREFS) || {};

const S = {
  phase: "boot",
  fatal: null,
  info: null,
  status: null,
  disk: null,
  // keys: custom keyboard shortcuts, { [command id]: combo | null } (see keys.js).
  prefs: Object.assign({}, DEFAULT_PREFS, SAVED_PREFS, { keys: cleanKeys(SAVED_PREFS.keys) }),
  session: freshSession(),
  pair: null,
  seen: null,
  failedSince: null,
  busy: {},
  // APM Sync. Stays empty, and nothing about it shows, until you sign in.
  // prompts: devices asking to join, shown one at a time over any view.
  // dismissed: closed without a decision; they come back on the next unlock.
  account: { supported: null, status: null, devices: [], prompts: [], dismissed: [], keysChanged: false, deleting: null },
  // The Vault: photos, videos and audio (media.*). supported stays null until
  // pm answers, and false for a pm without it.
  media: freshMedia(),
  v: 0
};
const emit = () => { S.v++; listeners.forEach((l) => l()); };

export const store = {
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  get: () => S,
  emit,
  savePrefs: (p) => { S.prefs = Object.assign({}, S.prefs, p); write(PREFS, S.prefs); emit(); }
};

export function useStore(sel) {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => store.subscribe(force), []);
  return sel ? sel(S) : S;
}

const hexOf = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
export const randHex = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hexOf(a); };

const arr = (x) => (Array.isArray(x) ? x : []);
function normItem(it) {
  return Object.assign({ space: "", fav: false, f: {}, passkeys: [], created: 0, modified: 0, used: 0, uses: 0, rotated: 0, versions: [], createdBy: "", source: "", privilege: "", exposed: false }, it, { f: it.f || {}, passkeys: arr(it.passkeys), versions: arr(it.versions) });
}
function normAssistant(a) {
  return Object.assign({ id: "", name: "", harness: "", created: 0, lastUsed: 0, uses: 0 }, a, { perms: arr(a && a.perms), created: toMs(a && a.created), lastUsed: toMs(a && a.lastUsed), uses: Number(a && a.uses) || 0, bypass: a && a.bypass === "always" ? "always" : "ask", bypassUntil: toMs(a && a.bypassUntil) });
}
function normTx(t) {
  const x = Object.assign({ id: "", client: "", op: "", summary: "", entry: null, created: 0, expires: 0, status: "pending", receipt: "", error: "", decidedVia: "", approveWith: "any" }, t);
  if (x.approveWith !== "touchid") x.approveWith = "any";
  return x;
}
// MCP settings (mcp_policy.json). A pm without them sends no policy: the defaults show and `known` is false.
export const MCP_DEFAULT_PERMS = ["list_vault", "search_vault", "get_entry", "decrypt_entry", "get_totp", "generate_password", "add_entry", "edit_entry", "delete_entry", "tx_list", "tx_abort"];
export const MCP_EXPIRY = [5, 15, 30, 60];
function normMcpPolicy(p) {
  const known = !!(p && typeof p === "object");
  const x = known ? p : {};
  const exp = Number(x.expiryMinutes);
  return {
    known,
    paused: !!x.paused,
    approveWith: x.approveWith === "touchid" ? "touchid" : "any",
    expiryMinutes: MCP_EXPIRY.includes(exp) ? exp : 15,
    newAssistants: x.newAssistants === "block" ? "block" : "ask",
    askBeforeSecrets: !!x.askBeforeSecrets,
    defaultPerms: Array.isArray(x.defaultPerms) ? x.defaultPerms.slice() : MCP_DEFAULT_PERMS.slice()
  };
}
function normalize(d) {
  const x = Object.assign({}, d);
  x.meta = Object.assign({ name: "Personal vault", path: "", created: 0, modified: 0, profile: "standard", custom: null, cipher: "AES-256-GCM", securityLevel: 1, alerts: false, alertEmail: "", anomaly: false, breachCheck: false, activeSpace: "", version: "" }, d.meta || {});
  x.auth = Object.assign({ touchId: false, touchIdAvailable: false }, d.auth || {});
  x.items = arr(d.items).map(normItem);
  x.trash = arr(d.trash).map(normItem);
  x.spaces = arr(d.spaces).map((s) => Object.assign({ color: 0, created: 0 }, s, { id: s.id != null ? s.id : s.name }));
  x.audit = arr(d.audit);
  x.history = arr(d.history);
  x.commits = arr(d.commits);
  x.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
  x.bridge = Object.assign({ token: "", port: 41417, running: false }, d.bridge || {});
  const r = d.recovery || {};
  x.recovery = Object.assign({ email: "", emailVerified: false, key: false, keyCreated: 0, codesCreated: 0, passkey: false, quorum: null }, r, { codes: r.codes && !Array.isArray(r.codes) ? r.codes : { total: arr(r.codes).length, unused: arr(r.codes).filter((c) => !c.used).length } });
  const m = d.mcp || {};
  x.mcp = Object.assign({ enabled: false, clients: {} }, m, { tokens: arr(m.tokens), tx: arr(m.tx).map(normTx), assistants: arr(m.assistants).map(normAssistant), clients: m.clients || {}, policy: normMcpPolicy(m.policy) });
  x.sessions = arr(d.sessions);
  x.cliSession = d.cliSession || { active: false };
  x.totpOrder = arr(d.totpOrder);
  x.newerFormat = d.newerFormat != null ? !!d.newerFormat : !!(S.status && S.status.newerFormat);
  x.readonly = !!d.readonly || x.newerFormat;
  return x;
}

function rememberVault() {
  const d = S.disk; const path = (S.status && S.status.path) || (d && d.meta.path);
  if (!d || !path) return;
  const cur = (S.prefs.vaults || {})[path] || {};
  if (cur.name === d.meta.name && cur.count === d.items.length) return;
  store.savePrefs({ vaults: Object.assign({}, S.prefs.vaults, { [path]: Object.assign({}, cur, { name: d.meta.name, count: d.items.length }) }) });
}

const vaultPath = () => (S.status && S.status.path) || (S.disk && S.disk.meta.path) || "";
const vaultPrefs = () => (S.prefs.vaults || {})[vaultPath()] || {};
function saveVaultPrefs(patch) {
  const path = vaultPath();
  if (!path) return;
  store.savePrefs({ vaults: Object.assign({}, S.prefs.vaults, { [path]: Object.assign({}, vaultPrefs(), patch) }) });
}

// The unlock screen names the signed-in account, so keep who it is with the
// vault's other lock-screen details (the account lives inside the vault).
function rememberAccount(st) {
  const cur = vaultPrefs().account || null;
  if (!st.signedIn) { if (cur) saveVaultPrefs({ account: null }); return; }
  const image = st.profile.image && st.profile.image.length <= 300000 ? st.profile.image : null;
  const next = { email: st.email, name: st.profile.name || "", image };
  if (cur && cur.email === next.email && cur.name === next.name && cur.image === next.image) return;
  saveVaultPrefs({ account: next });
}

function setDisk(snap) {
  S.disk = normalize(snap);
  S.session.readonly = S.disk.readonly || (S.session.readonlyUntil > Date.now());
  rememberVault();
  emit();
}

export const NEWER_VAULT = "This vault was updated by a newer pm. Update APM to edit it.";

function friendly(e) {
  const code = e && e.code;
  if (code === "vault_newer") return NEWER_VAULT;
  if (code === "locked") return "The vault is locked.";
  if (code === "readonly") return "This session is read-only.";
  if (code === "network") return "Could not connect. Check your connection and try again.";
  if (code === "media_locked") return "The Vault is locked. Unlock it to see its files.";
  if (code === "file_locked") return "This file has its own password. Enter it to open the file.";
  if (code === "wrong_password") return "That password isn't right.";
  if (code === "quota_exceeded") { const q = S.media.usage && S.media.usage.quota; return "Your APM Cloud storage is full" + (q ? " (" + U.size(q) + ")" : "") + ". Delete files to make room."; }
  if (code === "offline") return "APM can't reach APM Cloud. Check your connection and try again.";
  return (e && e.message) || "Something went wrong.";
}

async function call(method, params) {
  if (!api) throw Object.assign(new Error("The APM backend is not available."), { code: "internal" });
  try {
    const r = await api.call(method, params || {});
    if (r && r.snapshot) setDisk(r.snapshot);
    return r || {};
  } catch (e) {
    if (e && e.code === "locked" && S.session.unlocked) dropSession("expired");
    throw e;
  }
}

async function run(method, params, opts) {
  try {
    const r = await call(method, params);
    return Object.assign({ ok: true }, r);
  } catch (e) {
    const out = { ok: false, error: friendly(e), message: (e && e.message) || friendly(e), code: e && e.code, data: (e && e.data) || {} };
    if (!(opts && opts.quiet) && !(e && e.code === "locked")) ui.toast({ title: out.error, tone: "danger", icon: "triangle-alert", duration: 4200 });
    return out;
  }
}

function dropSession(reason) {
  const was = S.session.unlocked;
  S.session = Object.assign(freshSession(), { lockedAt: Date.now(), lockReason: reason || "manual" });
  S.disk = null;
  S.media = Object.assign(freshMedia(), { supported: S.media.supported });
  ui.close(); ui.cmd(false); ui.quick(null); ui.edit(null); ui.setMulti([]);
  ui.clearToast(); // it can name an item
  if (was) A.refreshStatus();
  emit();
}


async function loadSnapshot() {
  const r = await call("vault.snapshot");
  if (r && !r.snapshot && r.items) setDisk(r);
  return S.disk;
}

const byId = (id) => S.disk && (S.disk.items.find((x) => x.id === id) || S.disk.trash.find((x) => x.id === id));

const toMs = (t) => { const n = Number(t) || 0; return n && n < 1e12 ? n * 1000 : n; };
const normPair = (p) => (p && p.id ? { id: String(p.id), code: String(p.code || "").toUpperCase(), client: String(p.client || ""), expires: toMs(p.expires) } : null);
const newer = (a, b) => (!b || !b.ts || (a && a.ts >= toMs(b.ts)) ? a : { ts: toMs(b.ts), client: String(b.client || ""), origin: String(b.origin || "") });

function endPair(id, status) {
  const p = S.pair;
  if (!p || p.id !== id) return;
  S.pair = null;
  emit();
  const who = p.client || "Your browser";
  if (status === "approved") ui.toast({ title: who + " is connected", description: "It can fill from this vault while it is unlocked.", icon: "circle-check" });
  else if (status === "denied") ui.toast({ title: "Connection denied", description: who + " was not connected.", tone: "neutral", icon: "circle-x" });
  else if (status === "expired") ui.toast({ title: "Connection request expired", description: "Choose Connect in the extension to try again.", tone: "neutral", icon: "clock" });
}

export const A = {};
const ASKS = { connect: " wants to use your vault", add_entry: " is asking to add an item", delete_entry: " is asking to delete an item", get_entry: " wants to read an item", decrypt_entry: " wants to read an item", get_totp: " wants a 2FA code", search_vault: " wants to search your vault" };

A.boot = async () => {
  if (!api) { S.phase = "fatal"; S.fatal = "The APM backend bridge is missing. Start the app with pnpm dev."; emit(); return; }
  try {
    S.info = await api.app.info().catch(() => null);
    try { S.hello = await api.call("app.hello", {}); } catch (e) { S.hello = null; }
    const st = await call("vault.status");
    S.status = st;
    await A.bridgeInfo();
    if (st.unlocked) {
      if (await loadSnapshot()) S.session = Object.assign(freshSession(), { unlocked: true, unlockedAt: Date.now() });
    } else if (st.exists && st.cliSession) {
      try { const u = await call("vault.unlockSession"); S.failedSince = (u && u.failedSince) || null; if (!S.disk) await loadSnapshot(); S.session = Object.assign(freshSession(), { unlocked: true, unlockedAt: Date.now() }); } catch (e) { S.disk = null; }
    }
    S.phase = "ready";
    if (S.session.unlocked) setTimeout(noticeFailed, 400);
  } catch (e) {
    S.phase = "fatal"; S.fatal = friendly(e);
  }
  emit();
  api.on("vault.changed", (d) => { if (S.session.unlocked && d && d.snapshot) setDisk(d.snapshot); });
  api.on("vault.locked", (d) => { if (S.session.unlocked) { dropSession((d && d.reason) || "backend"); ui.toast({ title: "Vault locked", description: d && d.message ? d.message : null, tone: "neutral", icon: "lock" }); } });
  api.on("vault.unlocked", async (d) => {
    if (S.session.unlocked) { if (d && d.snapshot) setDisk(d.snapshot); return; }
    try { if (d && d.snapshot) setDisk(d.snapshot); else await loadSnapshot(); } catch (e) { return; }
    if (!S.disk || S.session.unlocked) return;
    S.failedSince = (d && d.failedSince) || null;
    const failed = !!(S.failedSince && Number(S.failedSince.count) > 0);
    A.enter();
    if (!failed && !U.mobile) ui.toast({ title: "Unlocked from the browser", description: d && d.via === "browser-touchid" ? U.os("With Touch ID") : null, tone: "neutral", icon: "lock-open" });
  });
  api.on("bridge.pair", (d) => { const p = normPair(d); if (!p) return; S.pair = p; emit(); });
  api.on("bridge.pairDone", (d) => { if (d && d.id) endPair(String(d.id), d.status); });
  api.on("bridge.activity", (d) => { A.activity(); const seen = newer(S.seen, d); if (seen !== S.seen) { S.seen = seen; emit(); } });
  api.on("mcp.pending", async (d) => {
    if (!S.session.unlocked) return;
    try { await loadSnapshot(); } catch (e) {}
    const tx = d && d.tx;
    if (tx) ui.toast({ title: (tx.client || "An assistant") + (ASKS[tx.op] || " is asking to change an item"), description: tx.summary, tone: "neutral", icon: "bot", duration: 7000, action: { label: "Review", onClick: () => ui.go({ view: "settings", section: "ai" }) } });
  });
  // A request was decided somewhere else (the approval prompt, pm, another
  // window). Reload so Requests stops offering Approve for it.
  let resolvedTimer = null;
  api.on("mcp.resolved", () => {
    if (!S.session.unlocked) return;
    clearTimeout(resolvedTimer);
    resolvedTimer = setTimeout(() => { if (S.session.unlocked) loadSnapshot().catch(() => {}); }, 150);
  });
  api.on("backend.exit", (d) => { S.phase = "fatal"; S.fatal = "The APM backend stopped" + (d && d.message ? ": " + d.message : ".") + " Restart the app."; S.disk = null; S.session = freshSession(); emit(); });
  api.on("power", (d) => { const st = S.disk && S.disk.settings; if (!S.session.unlocked || !st) return; if (st.lockOnSleep && d && (d.state === "suspend" || d.state === "lock-screen")) A.lock("sleep"); });
  accountEvents();
  mediaEvents();
};

A.refreshStatus = async () => { try { S.status = await call("vault.status"); emit(); } catch (e) {} return S.status; };
A.hasVault = () => !!(S.status && S.status.exists);
A.lockInfo = () => {
  const st = S.status || {}; const cached = (S.prefs.vaults || {})[st.path] || {};
  return { name: cached.name || "Your vault", count: cached.count, path: st.path || "", profile: st.profile || null, touchId: !!(st.touchId && st.touchId.configured && st.touchId.available), account: cached.account || null, recovery: st.recovery || {}, size: st.size || 0, modified: st.modified || 0 };
};

A.createVault = async (o) => {
  const r = await run("vault.setup", { password: o.password, name: o.name || "Personal vault", profile: o.profile, custom: o.custom || null, cipher: o.cipher, spaces: o.spaces || [], touchId: !!o.touchId, alerts: !!o.alerts, alertEmail: o.alertEmail || "" }, { quiet: true });
  if (!r.ok) return r;
  if (!S.disk) await loadSnapshot();
  await A.refreshStatus();
  S.session = Object.assign(freshSession(), { unlocked: !o.hold, unlockedAt: Date.now() });
  emit();
  return r;
};

// Wrong passwords wait longer the more there are (pm and the app share the
// count): no wait for the first 3, then 30s, 1m, 5m, 15m, and 1h from the 8th.
A.unlock = async (password) => {
  try {
    const r = await call("vault.unlock", { password });
    S.failedSince = (r && r.failedSince) || null;
    if (!S.disk) await loadSnapshot();
    return { ok: true };
  } catch (e) {
    const data = (e && e.data) || {};
    const failures = Number(data.failures) || 0;
    const wait = Math.max(0, Math.ceil(Number(data.wait) || 0));
    if (e.code === "wrong_password") return { ok: false, error: "wrong", failures, wait };
    if (e.code === "cooldown") return { ok: false, error: "cooldown", failures, wait: wait || 30 };
    if (e.code === "recovery_required") return { ok: false, error: "recovery", failures, message: (e && e.message) || "" };
    return { ok: false, error: "other", message: friendly(e) };
  }
};
A.touchId = async () => {
  try { const r = await call("vault.unlockTouchID"); S.failedSince = (r && r.failedSince) || null; if (!S.disk) await loadSnapshot(); return { ok: true }; }
  catch (e) { return { ok: false, code: e.code, message: friendly(e), data: (e && e.data) || {} }; }
};
const SOURCE_NAMES = { cli: "the CLI", desktop: "this app", extension: "the browser extension", mcp: "an AI assistant", system: "APM" };
export const sourceName = (s) => SOURCE_NAMES[s] || String(s || "");
const andList = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
export function dayTime(ts) {
  const d = new Date(ts); const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (ts >= day) return "today " + time;
  if (ts >= day - 86400000) return "yesterday " + time;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " " + time;
}
// Shown once, right after an unlock that followed wrong passwords.
function noticeFailed() {
  const f = S.failedSince; S.failedSince = null;
  const n = f ? Number(f.count) || 0 : 0;
  if (!n) return;
  const last = toMs(f.last);
  const from = arr(f.sources).map(sourceName).filter(Boolean);
  ui.toast({ title: n + " wrong password" + (n === 1 ? "" : "s") + " since your last unlock", description: last ? "Last: " + dayTime(last) + (from.length ? " from " + andList(from) : "") + "." : null, tone: "warning", duration: 10000, action: { label: "Review activity", onClick: () => ui.go({ view: "watchtower", tab: "activity" }) } });
}
A.enter = (opts) => {
  S.session = Object.assign(freshSession(), { unlocked: true, unlockedAt: Date.now(), lastActive: Date.now() });
  if (opts && opts.readonly) A.readonly(opts.readonly);
  emit();
  noticeFailed();
};
A.lock = (reason) => {
  if (!S.session.unlocked && !S.disk) return;
  if (api) api.call("vault.lock", { reason: reason || "manual" }).catch(() => {});
  dropSession(reason);
};
A.activity = () => { S.session.lastActive = Date.now(); };
A.readonly = async (mins) => {
  const r = await run("vault.readonly", { minutes: mins });
  if (r.ok) { S.session.readonly = true; S.session.readonlyUntil = Date.now() + mins * 60000; emit(); }
  return r;
};
A.endReadonly = async () => {
  const r = await run("vault.readonly", { minutes: 0 });
  if (r.ok) { S.session.readonly = !!(S.disk && S.disk.readonly); S.session.readonlyUntil = 0; emit(); }
  return r;
};

A.addItem = async (item) => {
  const r = await run("item.add", { type: item.type, space: item.space || "", f: item.f || {}, fav: !!item.fav }, { quiet: true });
  if (!r.ok) return r;
  return { ok: true, item: r.item || { id: "", type: item.type, f: item.f, space: item.space || "" } };
};
A.updateItem = async (id, patch, note) => {
  const it = byId(id); if (!it) return { ok: false, error: "That item no longer exists." };
  const f = Object.assign({}, it.f, (patch && patch.f) || {});
  const space = patch && patch.space !== undefined ? patch.space : it.space || "";
  const r = await run("item.update", { id, f, space, note: note || "" });
  if (r.ok && r.item && ui.get().selected === id) ui.select(r.item.id);
  return r;
};
A.patchMeta = (id, patch) => run("item.meta", Object.assign({ id }, patch));
A.used = (id) => { if (api && S.session.unlocked && !S.session.readonly) api.call("item.used", { id }).then((r) => { if (r && r.snapshot) setDisk(r.snapshot); }).catch(() => {}); };
A.duplicate = async (id) => { const r = await run("item.duplicate", { id }); return r.ok ? r.item : null; };
A.deleteItems = async (ids) => {
  const gone = ids.map(byId).filter(Boolean);
  const r = await run("item.delete", { ids });
  if (!r.ok) return [];
  const trash = (S.disk && S.disk.trash) || [];
  const taken = new Set();
  return gone.map((g) => {
    const t = trash.filter((x) => !taken.has(x.id) && x.type === g.type && (x.space || "") === (g.space || "") && titleOf(x) === titleOf(g)).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0))[0];
    if (t) taken.add(t.id);
    return Object.assign({}, g, { trashId: t ? t.id : null });
  });
};
A.restoreItems = async (ids) => { const back = ids.map(byId).filter(Boolean); const r = await run("item.restore", { ids }); return r.ok ? back : []; };
A.purge = (ids) => run("item.purge", { ids });
A.emptyTrash = async () => { const n = S.disk ? S.disk.trash.length : 0; const r = await run("trash.empty"); return r.ok ? n : 0; };
A.moveItems = (ids, space) => run("item.move", { ids, space: space || "" });
A.favItems = (ids, on) => run("item.favorite", { ids, on: !!on });
A.restoreVersion = (id, index) => run("item.restoreVersion", { id, index });
A.useCode = (id, code) => run("item.useCode", { id, code });
A.itemFile = async (id) => { try { return await call("item.file", { id }); } catch (e) { ui.toast({ title: friendly(e), tone: "danger" }); return null; } };
A.saveItemFile = async (id, name) => {
  const path = await api.dialog.save({ title: "Save a copy", defaultPath: name || "file" });
  if (!path) return { ok: false, cancelled: true };
  const r = await run("item.saveFile", { id, path });
  if (r.ok) ui.toast({ title: "Saved " + path.split(/[\\/]/).pop(), icon: "download", action: U.mobile ? undefined : { label: "Show", onClick: () => api.shell.showItemInFolder(path) } });
  return r;
};
A.importItems = async (items) => run("item.import", { items: items.map((x) => ({ type: x.type, space: x.space || "", f: x.f })) });
A.totpOrder = (ids) => run("totp.order", { ids }, { quiet: true });

A.addSpace = async (name) => {
  const n = String(name || "").trim(); if (!n) return { ok: false, error: "Give the space a name." };
  const r = await run("space.add", { name: n }, { quiet: true });
  return r.ok ? { ok: true, space: { id: n, name: n } } : r;
};
A.renameSpace = (id, name) => run("space.rename", { id, name: String(name || "").trim() }, { quiet: true });
A.deleteSpace = (id, moveTo) => run("space.delete", { id, moveTo: moveTo || "" });
A.spaceColor = (id, color) => run("space.color", { id, color });

A.settings = (patch) => run("vault.settings", { patch });
A.meta = (patch) => run("vault.meta", patch);
A.setProfile = (profile, custom, cipher) => run("security.profile", { profile, custom: custom || null, cipher: cipher || "" }, { quiet: true });
A.changePassword = async (current, next) => {
  const r = await run("security.changePassword", { current, next }, { quiet: true });
  if (!r.ok && r.code === "wrong_password") return { ok: false, error: "That is not your current master password." };
  return r;
};
A.touchIdSet = async (on, password) => {
  const r = await run("security.touchId", { on: !!on, password: password || "" }, { quiet: true });
  if (!r.ok && r.code === "wrong_password") return { ok: false, error: "That is not your master password." };
  if (!r.ok && r.code === "touchid_unavailable") return { ok: false, error: U.os("Touch ID is not available on this Mac.") };
  await A.refreshStatus();
  return r;
};

A.recoveryEmailStart = (email) => run("recovery.email.start", { email }, { quiet: true });
A.recoveryEmailVerify = (code) => run("recovery.email.verify", { code }, { quiet: true });
A.newRecoveryKey = async () => { const r = await run("recovery.key.create"); return r.ok ? r.key : null; };
A.newCodes = async (count) => { const r = await run("recovery.codes.generate", { count }); return r.ok ? r.codes : null; };
A.recoveryPasskey = (on) => run(on ? "recovery.passkey.register" : "recovery.passkey.remove", {}, { quiet: true });
// Stops a registration waiting in the browser. The engine's method name lives
// here only; an engine without it just lets the browser page time out.
const PASSKEY_CANCEL = "recovery.passkey.cancel";
A.recoveryPasskeyCancel = () => run(PASSKEY_CANCEL, {}, { quiet: true });
A.newQuorum = (threshold, shares, key) => run("recovery.quorum.setup", { threshold, shares, key: key || "" }, { quiet: true });
A.resetRecovery = () => run("recovery.reset");

A.recoverStart = () => run("recover.start", {}, { quiet: true });
A.recoverEmailSend = (email) => run("recover.email.send", { email }, { quiet: true });
A.recoverEmailVerify = (code) => run("recover.email.verify", { code }, { quiet: true });
A.recoverVerify = (method, value, shares, email) => run("recover.verify", { method, value: value || "", shares: shares || [], email: email || "" }, { quiet: true });
A.recoverReset = async (password) => { const r = await run("recover.reset", { password }, { quiet: true }); if (r.ok) { if (!S.disk) await loadSnapshot(); await A.refreshStatus(); } return r; };

A.undo = (steps) => run("lgit.undo", { steps: steps || 1 }, { quiet: true });
A.checkout = (id) => run("lgit.checkout", { id }, { quiet: true });
A.squash = (keep) => run("lgit.squash", { keep });
A.prune = () => run("lgit.prune");
A.verify = () => run("lgit.verify", {}, { quiet: true });

A.passkeyRemove = (credentialId) => run("passkey.remove", { credentialId });
A.passkeyRename = (credentialId, label) => run("passkey.rename", { credentialId, label: String(label || "").trim().slice(0, 120) });
A.bridgeRotate = () => run("bridge.rotate");
A.iconsGet = (hosts) => call("icons.get", { hosts });
A.iconsClear = () => run("icons.clear", {}, { quiet: true });
A.on = (event, cb) => (api && api.on ? api.on(event, cb) : () => {});
A.bridgeInfo = async () => {
  try {
    const r = await call("bridge.info");
    S.seen = newer(S.seen, r.lastSeen);
    if (!S.pair && r.pair) S.pair = normPair(r.pair);
    emit();
    return r;
  } catch (e) { return null; }
};
A.pairRespond = async (id, allow) => {
  const r = await run("bridge.pairRespond", { id: String(id), allow: !!allow }, { quiet: true });
  if (r.ok) endPair(id, r.status || (allow ? "approved" : "denied"));
  else if (["not_found", "pair_expired", "pair_denied"].includes(r.code)) endPair(id, "expired");
  else ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert", duration: 4200 });
  return r;
};
A.pairExpire = (id) => endPair(id, "expired");
A.bridgeSeen = () => newer(S.seen, S.disk && S.disk.bridge.lastSeen);

// MCP. Assistants pair once through the approval panel; tokens are legacy.
let harnesses = null;
A.mcpHarnesses = async (fresh) => {
  if (harnesses && !fresh) return { ok: true, harnesses };
  const r = await run("mcp.harnesses", {}, { quiet: true });
  if (r.ok) harnesses = arr(r.harnesses).filter((x) => x && x.id).map((x) => Object.assign({ name: x.id, kind: "cli", command: "", url: "", restart: "", notes: "" }, x));
  return r.ok ? { ok: true, harnesses } : r;
};
A.lastHarness = () => vaultPrefs().harness || null;
A.setLastHarness = (id) => { if (vaultPrefs().harness !== id) saveVaultPrefs({ harness: id }); };
A.assistantRevoke = (id) => run("mcp.assistant.revoke", { id });
A.assistantPerms = (id, perms) => run("mcp.assistant.perms", { id, perms: arr(perms) }, { quiet: true });
A.tokenRevoke = (id) => run("mcp.token.revoke", { id });
A.txDecide = (id, approve) => run("mcp.tx.decide", { id, approve: !!approve, via: "click" });
// Loosening a setting needs the vault unlocked; the backend says so, and its words are shown.
const MCP_OLD = "This version of pm can't change MCP settings yet. Update pm and try again.";
async function mcpRun(method, params) {
  const r = await run(method, params, { quiet: true });
  if (!r.ok) {
    if (r.code === "unsupported") r.error = MCP_OLD;
    else if (r.message) r.error = r.message;
    ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert", duration: 4200 });
  }
  return r;
}
A.mcpPolicy = (partial) => mcpRun("mcp.policy.set", Object.assign({}, partial));
A.assistantBypass = (id, mode) => mcpRun("mcp.assistant.bypass", { id, mode });
A.openLink = async (url) => {
  if (!api || !api.shell) return { ok: false, error: "Links can't be opened here." };
  try { await api.shell.openExternal(String(url)); return { ok: true }; } catch (e) { return { ok: false, error: friendly(e), code: e && e.code }; }
};

A.sessionIssue = (o) => run("sessions.issue", o, { quiet: true });
A.sessionRevoke = (id) => run("sessions.revoke", { id });

A.exportData = (o) => run("data.export", o, { quiet: true });
A.importData = (o) => run("data.import", o, { quiet: true });
A.transferFormats = () => run("transfer.formats", {}, { quiet: true });
A.transferPreview = (o) => run("transfer.preview", o, { quiet: true });
A.transferPlan = (token, space, keepSpaces) => run("transfer.plan", { token, space: space || "", keepSpaces: !!keepSpaces }, { quiet: true });
A.transferApply = (token, space, keepSpaces, decisions) => run("transfer.apply", { token, space: space || "", keepSpaces: !!keepSpaces, decisions: decisions || {} }, { quiet: true });
A.transferDiscard = (token) => { if (token && api && S.session.unlocked) api.call("transfer.discard", { token }).catch(() => {}); };
A.transferCompare = (o) => run("transfer.compare", o, { quiet: true });
A.exportPreview = (o) => run("transfer.exportPreview", o, { quiet: true });
A.exportFile = (o) => run("transfer.export", o, { quiet: true });
A.backup = async () => {
  const name = "vault-" + new Date().toISOString().slice(0, 10) + ".dat";
  const path = await api.dialog.save({ title: "Save an encrypted backup", defaultPath: name, filters: [{ name: "APM vault", extensions: ["dat"] }] });
  if (!path) return { ok: false, cancelled: true };
  const r = await run("vault.backup", { path });
  if (r.ok) ui.toast({ title: "Backup saved", description: path.split(/[\\/]/).pop(), icon: "download", action: U.mobile ? undefined : { label: "Show", onClick: () => api.shell.showItemInFolder(path) } });
  return r;
};
A.cleanupScan = () => run("cleanup.scan", {}, { quiet: true });

// Watchtower and Activity. pm runs every check; the app only shows them.
A.wtScan = (space) => run("watchtower.scan", { space: space || "" }, { quiet: true });
A.wtDismiss = (id, reason, days) => run("watchtower.dismiss", { id, reason, days: days || 0 }, { quiet: true });
A.wtRestore = (id) => run("watchtower.restore", { id }, { quiet: true });
A.wtBreach = (enabled) => run("watchtower.breach", { enabled: !!enabled }, { quiet: true });
A.wtBreachCheck = () => run("watchtower.breachCheck", {}, { quiet: true });
// An older pm has no watchtower.markExposed; the item.meta flag does the same.
A.markExposed = async (id, exposed) => {
  const r = await run("watchtower.markExposed", { itemId: id, exposed: !!exposed }, { quiet: true });
  return !r.ok && r.code === "unsupported" ? A.patchMeta(id, { exposed: !!exposed }) : r;
};
A.activityList = () => run("activity.list", { limit: 200, includeAcknowledged: true }, { quiet: true });
A.activityAck = (id) => run("activity.ack", { id }, { quiet: true });
A.activityAckAll = () => run("activity.ackAll", {}, { quiet: true });
A.cleanupApply = (ids) => run("cleanup.apply", { ids });
A.audit = (action, details) => { if (api && S.session.unlocked) api.call("audit.log", { action, details: details || "" }).then((r) => { if (r && r.snapshot) setDisk(r.snapshot); }).catch(() => {}); };
A.destroy = async (confirm) => {
  const r = await run("vault.destroy", { confirm }, { quiet: true });
  if (r.ok) { S.session = freshSession(); S.disk = null; await A.refreshStatus(); emit(); }
  return r;
};

A.copyValue = (text) => {
  const v = String(text == null ? "" : text);
  if (api && api.clipboard) return api.clipboard.write(v).catch(() => {});
  try { return navigator.clipboard.writeText(v).catch(() => {}); } catch (e) { return Promise.resolve(); }
};

export function audit(action, details) { A.audit(action, details); }

// APM Sync (server/api/PROTOCOL.md, "Desktop RPC"). Optional and off by
// default: pm makes no network call and the app shows nothing but the
// Settings page until you sign in. pm does the crypto and the sync loop; the
// app shows its state and passes your choices on.
const SYNC_STATES = ["off", "idle", "syncing", "offline", "error"];
const DEVICE_STATES = ["approved", "pending", "revoked"];
export const parseTime = (t) => { if (!t) return 0; if (typeof t === "number") return toMs(t); const n = Date.parse(t); return Number.isFinite(n) ? n : 0; };
const wordsOf = (w) => (Array.isArray(w) ? w : String(w || "").split(/[\s,]+/)).map((x) => String(x).trim()).filter(Boolean);
export function normDevice(d) {
  const x = d || {};
  return { id: String(x.id || ""), name: String(x.name || ""), platform: String(x.platform || ""), status: DEVICE_STATES.includes(x.status) ? x.status : "approved", words: wordsOf(x.words), createdAt: parseTime(x.createdAt), lastSeen: parseTime(x.lastSeen) };
}
const normProfile = (p) => ({ name: String((p && p.name) || "").trim(), image: p && typeof p.image === "string" && /^data:image\/|^https?:/.test(p.image) ? p.image : null });
// Present only while syncing. total 0 means pm doesn't know the count yet.
function normProgress(p) {
  if (!p || typeof p !== "object") return null;
  const total = Math.max(0, Math.floor(Number(p.total) || 0));
  return { phase: p.phase === "push" ? "push" : "pull", done: Math.min(Math.max(0, Math.floor(Number(p.done) || 0)), total || Infinity), total };
}
export function normAccount(st) {
  const x = st || {};
  const sy = x.sync || {};
  return {
    signedIn: !!x.signedIn,
    email: String(x.email || ""),
    device: x.device ? normDevice(x.device) : null,
    needsEmailVerification: !!x.needsEmailVerification,
    keysChanged: !!x.keysChanged,
    locked: !!x.locked,
    cloudOnly: !!x.cloudOnly,
    // Signed in means the vault lives in APM Cloud; an older pm only says cloudOnly.
    storage: x.storage === "cloud" || x.storage === "local" ? x.storage : x.cloudOnly ? "cloud" : "local",
    offlineCopy: !!x.offlineCopy,
    convertedNotice: x.convertedNotice ? String(x.convertedNotice) : null,
    server: String(x.server || ""),
    profile: normProfile(x.profile),
    sync: { enabled: !!sy.enabled, state: SYNC_STATES.includes(sy.state) ? sy.state : sy.enabled ? "idle" : "off", lastSync: parseTime(sy.lastSync), error: String(sy.error || ""), progress: normProgress(sy.progress) }
  };
}
// A result is the status itself, or carries it as `status`.
const statusIn = (r) => (r && r.status && typeof r.status === "object" ? r.status : r && r.signedIn !== undefined ? r : null);

function setAccount(st) {
  if (!st) return;
  const prev = S.account.status;
  const next = normAccount(st);
  // A locked vault knows nothing about the account: keep what we had.
  if (next.locked) { if (!S.account.locked || S.account.supported !== true) { S.account = Object.assign({}, S.account, { supported: true, locked: true }); emit(); } return; }
  // pm keeps keysChanged until account.updatePassword, so it survives a restart.
  S.account = Object.assign({}, S.account, { supported: true, locked: false, status: next, keysChanged: next.keysChanged });
  rememberAccount(next);
  if (!next.signedIn) S.account = Object.assign({}, S.account, { devices: [], prompts: [], dismissed: [], keysChanged: false });
  else if (next.device && next.device.status === "approved") askNotifyPermission();
  // Signed out without asking: another device revoked this one.
  if (prev && prev.signedIn && !next.signedIn && !accountLeaving) ui.toast({ title: "Signed out of your APM account", description: "This device was removed from the account. The vault on it stays.", tone: "neutral", icon: "log-out", duration: 6000 });
  if (S.session.unlocked && prev && prev.device && prev.device.status === "pending" && next.device && next.device.status === "approved") ui.toast({ title: "This device can sync now", icon: "circle-check" });
  emit();
}
let accountLeaving = false;

// What the sidebar and Settings show: null when signed out.
export function syncView(acc) {
  const st = acc && acc.status;
  if (!st || !st.signedIn) return null;
  if (acc.keysChanged) return { state: "password" };
  if (st.device && st.device.status === "pending") return { state: "pending" };
  if (st.needsEmailVerification) return { state: "pending", word: "Verify your email" };
  if (!st.sync.enabled) return { state: "off" };
  return { state: st.sync.state, lastSync: st.sync.lastSync, error: st.sync.error, progress: st.sync.state === "syncing" ? st.sync.progress : null };
}

// An older pm has no account methods at all ("Unknown method account.status.").
// A pm without a sign-in server also says unsupported; that message is shown as it is.
const olderPm = (code, message) => code === "unsupported" && /unknown method/i.test(String(message || ""));
async function acct(method, params) {
  const r = await run(method, params, { quiet: true });
  if (r.ok) setAccount(statusIn(r));
  else if (olderPm(r.code, r.message)) { S.account = Object.assign({}, S.account, { supported: false }); r.error = "This version of pm doesn't have APM Sync yet. Update APM and try again."; emit(); }
  else if (r.message) r.error = r.message;
  return r;
}

A.accountStatus = async () => {
  try { setAccount(statusIn(await call("account.status"))); }
  catch (e) { if (e && olderPm(e.code, e.message)) { S.account = Object.assign({}, S.account, { supported: false }); emit(); } }
  return S.account.status;
};
// Every account keeps the vault in APM Cloud; signing up moves it there.
A.signUp = (email) => acct("account.signUp", { email: String(email || "").trim() });
A.dismissNotice = () => acct("account.dismissNotice");
A.signIn = (email) => acct("account.signIn", { email: String(email || "").trim() });
// Welcome, no vault yet: pm signs in, waits for approval, makes the vault with
// the same master password and pulls. It answers when all of that is done;
// account.changed and sync.changed report the steps in between.
A.signInNew = (email, password, path) => acct("account.signInNew", Object.assign({ email: String(email || "").trim(), password: String(password || "") }, path ? { path: String(path) } : {}));
// name and image are optional; image null removes the photo.
A.updateProfile = (patch) => {
  const p = {};
  if (patch && patch.name !== undefined) p.name = String(patch.name || "").trim();
  if (patch && patch.image !== undefined) p.image = patch.image || null;
  return acct("account.updateProfile", p);
};
A.finishSignInNew = async () => {
  await A.refreshStatus();
  try { if (!S.disk) await loadSnapshot(); } catch (e) {}
  if (S.disk) A.enter();
  return !!S.disk;
};
// Signing out of a cloud vault erases the encrypted offline copy too, so
// nothing of the vault stays on this device.
A.signOut = async () => {
  const st = S.account.status;
  const wasCloudOnly = !!(st && (st.cloudOnly || st.storage === "cloud"));
  accountLeaving = true;
  const r = await acct("account.signOut");
  accountLeaving = false;
  if (r.ok) {
    if (wasCloudOnly) {
      S.disk = null;
      S.session = freshSession();
      emit();
      await A.refreshStatus();
      ui.toast({ title: "Signed out of your APM account", description: "The vault is no longer on this device. Sign in again to get it back.", tone: "neutral", icon: "log-out" });
    } else {
      ui.toast({ title: "Signed out of your APM account", description: "The vault on this device stays.", tone: "neutral", icon: "log-out" });
    }
  }
  return r;
};
// pm downloads everything, Vault files included, writes vault.dat on this
// device and wipes every other device. Progress comes as
// account.delete.progress.
A.deleteAccount = async () => {
  accountLeaving = true;
  S.account = Object.assign({}, S.account, { deleting: { phase: "downloading", done: 0, total: 0 } }); emit();
  const r = await acct("account.delete", {});
  accountLeaving = false;
  S.account = Object.assign({}, S.account, { deleting: null }); emit();
  if (r.ok) {
    await A.refreshStatus();
    A.mediaList();
    ui.toast({ title: "Account deleted", description: "The vault and its Vault files are saved on this device.", tone: "neutral", icon: "trash-2" });
  }
  return r;
};
A.updatePassword = async (password) => {
  const r = await acct("account.updatePassword", { password: String(password || "") });
  if (r.ok) { S.account = Object.assign({}, S.account, { keysChanged: false }); emit(); }
  else if (r.code === "wrong_password") r.error = "That isn't the new master password. Try again.";
  return r;
};
// sync.now answers with the status even when the sync fails; the failure is
// in status.sync.error.
A.syncNow = () => acct("sync.now");
// Sign-up email: Neon Auth sends a 6-digit code.
A.verifyEmail = async (code) => {
  const r = await acct("account.verifyEmail", { code: String(code || "").replace(/\D/g, "") });
  if (!r.ok && r.code === "code_expired" && !r.message) r.error = "That code expired. Send a new one.";
  return r;
};
A.resendVerification = async () => {
  const r = await run("account.resendVerification", {}, { quiet: true });
  if (r.ok) setAccount(statusIn(r));
  else if (r.message) r.error = r.message;
  r.retryAfter = Math.max(0, Number(r.data && r.data.retryAfter) || 0);
  return r;
};
A.syncEnabled = (on) => acct("sync.setEnabled", { enabled: !!on });

A.devicesList = async () => {
  const r = await run("devices.list", {}, { quiet: true });
  if (r.ok) {
    const devices = arr(r.devices).map(normDevice);
    const waiting = devices.filter((d) => d.status === "pending" && !isMe(d.id));
    // Keep the queue in step with the list: requests decided elsewhere go,
    // ones missed while away (asleep, locked, closed) join.
    const prompts = S.account.prompts.filter((p) => waiting.some((d) => d.id === p.id))
      .concat(waiting.filter((d) => !S.account.prompts.some((p) => p.id === d.id) && !S.account.dismissed.includes(d.id)));
    S.account = Object.assign({}, S.account, { devices, prompts });
    emit();
  }
  return r;
};
const isMe = (id) => { const me = S.account.status && S.account.status.device; return !!(me && me.id === id); };
// Devices asking to join, whether their prompt is queued or was closed.
export function pendingRequests(acc) {
  const a = acc || S.account;
  const out = a.prompts.slice();
  for (const d of a.devices) if (d.status === "pending" && !out.some((x) => x.id === d.id) && !(a.status && a.status.device && a.status.device.id === d.id)) out.push(d);
  return out;
}
// The account's device list follows the events too, so a closed prompt still
// counts as waiting before the list is fetched again.
function noteDevice(dev) {
  const devices = S.account.devices.filter((x) => x.id !== dev.id).concat([dev]);
  S.account = Object.assign({}, S.account, { devices });
}
function forgetDevice(id) {
  S.account = Object.assign({}, S.account, { devices: S.account.devices.filter((x) => !(x.id === id && x.status === "pending")) });
}
function queuePrompt(dev) {
  if (!dev || !dev.id || isMe(dev.id)) return;
  noteDevice(dev);
  if (S.account.dismissed.includes(dev.id)) { emit(); return; }
  const i = S.account.prompts.findIndex((x) => x.id === dev.id);
  const prompts = S.account.prompts.slice();
  if (i >= 0) prompts[i] = dev; else prompts.push(dev);
  S.account = Object.assign({}, S.account, { prompts });
  emit();
}

// Phones post the OS notification from the page (the desktop app's main
// process does its own). Once per device; never the words.
const notified = new Set();
const PLATFORM_LABELS = { macos: "macOS", darwin: "macOS", windows: "Windows", win32: "Windows", linux: "Linux", android: "Android", ios: "iOS" };
export function signInNotice(dev, locked) {
  const label = PLATFORM_LABELS[String(dev.platform || "").toLowerCase()];
  const who = (dev.name || "A new device") + (label ? " (" + label + ")" : "");
  return { title: "New sign-in request", body: who + " wants to sync with your APM account." + (locked ? " Unlock APM to review it." : "") };
}
function phoneNotify(dev, locked) {
  const phone = api && api.android;
  if (!phone || !phone.notifySignIn || notified.has(dev.id)) return;
  notified.add(dev.id);
  const n = signInNotice(dev, locked);
  phone.notifySignIn({ id: dev.id, title: n.title, body: n.body }).catch(() => {});
}
function phoneUnnotify(id) {
  const phone = api && api.android;
  if (phone && phone.cancelSignIn) phone.cancelSignIn(String(id)).catch(() => {});
}
let notifyAsked = false;
function askNotifyPermission() {
  const phone = api && api.android;
  if (notifyAsked || !phone || !phone.requestNotifications) return;
  notifyAsked = true;
  phone.requestNotifications().catch(() => {});
}
const deviceName = (id) => { const d = S.account.devices.concat(S.account.prompts).find((x) => x.id === id); return (d && d.name) || "The device"; };
const dropPrompt = (id) => { S.account = Object.assign({}, S.account, { prompts: S.account.prompts.filter((x) => x.id !== id), dismissed: S.account.dismissed.filter((x) => x !== id) }); emit(); phoneUnnotify(id); };
async function decide(method, id, done) {
  const name = deviceName(id);
  const r = await run(method, { id: String(id) }, { quiet: true });
  // Gone already: someone decided on another device, or it expired.
  if (r.ok || r.code === "not_found") { dropPrompt(id); A.devicesList(); }
  if (r.ok) ui.toast(done(name));
  else if (r.message) r.error = r.message;
  return r;
}
A.deviceApprove = (id) => decide("devices.approve", id, (n) => ({ title: "Approved " + n, description: "It can sync this vault now.", icon: "circle-check" }));
A.deviceDeny = (id) => decide("devices.deny", id, (n) => ({ title: "Denied " + n, description: "It was not added to your account.", tone: "neutral", icon: "circle-x" }));
A.deviceRevoke = (id) => decide("devices.revoke", id, (n) => ({ title: "Revoked " + n, description: "It signs out the next time it connects.", tone: "neutral", icon: "log-out" }));
// Closing a prompt is not a denial: the request stays, and its prompt comes
// back on the next unlock or from the sidebar.
A.dismissPrompt = (id) => { S.account = Object.assign({}, S.account, { prompts: S.account.prompts.filter((x) => x.id !== id), dismissed: S.account.dismissed.concat(S.account.dismissed.includes(id) ? [] : [id]) }); emit(); };
// Shows the prompts again: every waiting request, or just id (a tapped
// notification). Locked, they open after unlock.
A.reviewPending = (id) => {
  const ids = id ? [String(id)] : pendingRequests().map((d) => d.id);
  S.account = Object.assign({}, S.account, { dismissed: S.account.dismissed.filter((x) => !ids.includes(x)) });
  for (const d of pendingRequests()) if (ids.includes(d.id)) queuePrompt(d);
  emit();
  if (S.session.unlocked && S.account.status && S.account.status.signedIn) return A.devicesList();
  return Promise.resolve({ ok: true });
};

A.linkCreate = async () => {
  const r = await run("link.create", {}, { quiet: true });
  if (!r.ok) { if (r.message) r.error = r.message; return r; }
  return { ok: true, payload: String(r.payload || ""), code: String(r.code || ""), expiresAt: parseTime(r.expiresAt) };
};
// A link payload is apm-link:1:<base64url(email)>:<code>.
export function parseLink(text) {
  const t = String(text || "").trim();
  const m = t.match(/^apm-link:1:([A-Za-z0-9_-]+={0,2}):(\S+)$/i);
  if (!m) return null;
  let email = "";
  try { const b = m[1].replace(/-/g, "+").replace(/_/g, "/"); email = decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4)))); } catch (e) { email = ""; }
  return { payload: t, email, code: m[2] };
}
A.linkRedeem = (text) => { const t = String(text || "").trim(); return acct("link.redeem", parseLink(t) ? { payload: t } : { code: t.replace(/\s+/g, "") }); };
A.emailCode = async () => { const r = await run("device.emailCode", {}, { quiet: true }); if (!r.ok && r.message) r.error = r.message; r.retryAfter = Math.max(0, Number(r.data && r.data.retryAfter) || 0); return r; };
A.verifyCode = (code) => acct("device.verify", { code: String(code || "").replace(/\D/g, "") });

function accountEvents() {
  api.on("account.changed", (d) => setAccount(statusIn(d)));
  api.on("sync.changed", (d) => setAccount(statusIn(d)));
  // pm reports a request when it arrives, and again whenever it catches up
  // (unlock, a reconnected stream). Each device is queued once.
  api.on("device.pending", (d) => {
    const raw = d && d.device;
    if (!raw || (raw.status && raw.status !== "pending")) return;
    const dev = Object.assign(normDevice(raw), { status: "pending" });
    if (!dev.id || isMe(dev.id)) return;
    phoneNotify(dev, !!(d.locked || !S.session.unlocked));
    queuePrompt(dev);
  });
  // Another device approved or denied it.
  api.on("device.decided", (d) => { if (d && d.id) { forgetDevice(String(d.id)); dropPrompt(String(d.id)); if (S.session.unlocked) A.devicesList(); } });
  // A tapped notification (desktop or phone).
  api.on("sync.review", (d) => { A.reviewPending(d && d.id ? String(d.id) : null); });
  api.on("account.delete.progress", (d) => {
    if (!S.account.deleting || !d) return;
    const total = Math.max(0, Math.floor(Number(d.total) || 0));
    S.account = Object.assign({}, S.account, { deleting: { phase: d.phase === "writing" ? "writing" : "downloading", done: Math.min(Math.max(0, Math.floor(Number(d.done) || 0)), total || Infinity), total } });
    emit();
  });
  api.on("keys.changed", () => { S.account = Object.assign({}, S.account, { keysChanged: true }); emit(); });
  api.on("vault.wiped", (d) => {
    S.disk = null;
    S.session = freshSession();
    S.account = Object.assign({}, S.account, { status: null, devices: [], prompts: [], dismissed: [], keysChanged: false });
    emit();
    A.refreshStatus();
    ui.toast({ title: "Cloud sync was cancelled", description: (d && d.reason) || "The local vault copy on this device was removed.", tone: "neutral", icon: "trash-2", duration: 6000 });
  });
  // Status is read once at start and again on every unlock. Reading it makes
  // no network call, so a signed-out vault stays offline.
  let was = null;
  // Each unlock also brings back closed prompts and lists the account's
  // devices, for requests made while this device was locked or closed.
  listeners.add(() => {
    const u = S.session.unlocked; if (u === was) return; was = u;
    if (!u) return;
    if (S.account.dismissed.length) { S.account = Object.assign({}, S.account, { dismissed: [] }); emit(); }
    A.accountStatus().then((st) => { if (st && st.signedIn && st.device && st.device.status === "approved" && S.session.unlocked) A.devicesList(); });
  });
  A.accountStatus();
}

// The Vault (CONTRACT, "Desktop RPC", media.*). pm encrypts, uploads and
// streams; the app lists, picks files and shows them. While the Vault lock is
// closed pm lists nothing, so no names leak.
const MEDIA_TYPES = ["photo", "video", "audio", "file"];
export function normMediaItem(m) {
  const x = m || {};
  return {
    id: String(x.id || ""),
    type: MEDIA_TYPES.includes(x.type) ? x.type : "photo",
    name: String(x.name || x.fileName || "Untitled"),
    fileName: String(x.fileName || x.name || ""),
    mime: String(x.mime || ""),
    size: Math.max(0, Number(x.size) || 0),
    // Seconds, when pm knows a video's or a recording's length.
    duration: Math.max(0, Number(x.duration) || 0),
    addedAt: parseTime(x.addedAt),
    thumb: typeof x.thumb === "string" && /^data:image\//.test(x.thumb) ? x.thumb : null,
    // The thumbnail's width over height, 0 when it can't be read from the header.
    ratio: thumbRatio(x.thumb),
    locked: !!x.locked,
    remote: !!x.remote,
    space: String(x.space || ""),
    tags: Array.isArray(x.tags) ? x.tags.map(String) : [],
    expiry: String(x.expiry || "")
  };
}
export function normMedia(r) {
  const x = r || {};
  const lock = x.lock || {};
  const mode = ["none", "master", "password"].includes(lock.mode) ? lock.mode : "none";
  const u = x.usage;
  return {
    items: (Array.isArray(x.items) ? x.items : []).map(normMediaItem).filter((m) => m.id).sort((a, b) => b.addedAt - a.addedAt),
    storage: x.storage === "cloud" ? "cloud" : "local",
    usage: u && Number(u.quota) > 0 ? { used: Math.max(0, Number(u.used) || 0), quota: Number(u.quota) } : null,
    lock: { mode, open: mode === "none" ? true : !!lock.open }
  };
}
export const setMedia = (patch) => { S.media = Object.assign({}, S.media, patch); emit(); };
A.mediaList = async () => {
  if (!api || !S.session.unlocked) return S.media;
  try { setMedia(Object.assign({ supported: true, loaded: true, error: "" }, normMedia(await call("media.list")))); }
  catch (e) {
    if (e && olderPm(e.code, e.message)) setMedia({ supported: false, loaded: true });
    else if (e && e.code === "media_locked") setMedia({ supported: true, loaded: true, items: [], lock: Object.assign({}, S.media.lock, { open: false }) });
    else setMedia({ error: (e && e.message) || "APM couldn't read the Vault." });
  }
  return S.media;
};
// Quiet: each screen words its own errors.
const mediaRun = (method, params) => run(method, params, { quiet: true });
A.mediaUnlockGate = async (o) => {
  const r = await mediaRun("media.unlockGate", o && o.biometric ? { biometric: true } : { password: String((o && o.password) || "") });
  if (r.ok) await A.mediaList();
  return r;
};
A.mediaLockGate = async () => { const r = await mediaRun("media.lockGate", {}); await A.mediaList(); return r; };
A.mediaSetLock = async (mode, opts) => {
  const p = { mode, current: String((opts && opts.current) || "") };
  if (mode === "password") p.password = String((opts && opts.password) || "");
  const r = await mediaRun("media.setLock", p);
  if (r.ok) await A.mediaList();
  return r;
};
A.mediaAdd = async (path, o) => {
  const opts = o || {};
  const r = await mediaRun("media.add", Object.assign({ path }, opts));
  if (opts.id && S.media.progressById && S.media.progressById[opts.id]) {
    const next = Object.assign({}, S.media.progressById);
    delete next[opts.id];
    setMedia({ progressById: next });
  }
  return r;
};
// Best-effort RAM prefetch for unlocked remote photos; ignored on older pm.
A.mediaPrefetch = (ids) => {
  if (!api || !S.session.unlocked || !Array.isArray(ids) || !ids.length) return Promise.resolve();
  const clean = ids.filter((x) => typeof x === "string" && x).slice(0, 16);
  if (!clean.length) return Promise.resolve();
  return api.call("media.prefetch", { ids: clean }).catch(() => {});
};
A.mediaUnlockFile = (id, password) => mediaRun("media.unlockFile", { id, password: String(password || "") });
A.mediaSetFilePassword = (id, password, current) => mediaRun("media.setFilePassword", Object.assign({ id, password: password ? String(password) : null }, current ? { current: String(current) } : {}));
A.mediaRename = (id, name) => mediaRun("media.rename", { id, name: String(name || "").trim() });
A.mediaDelete = (id) => mediaRun("media.delete", { id });
A.mediaExport = async (it) => {
  const path = await api.dialog.save({ title: "Export " + it.fileName, defaultPath: it.fileName || it.name });
  if (!path) return { ok: false, cancelled: true };
  const r = await mediaRun("media.export", { id: it.id, path });
  if (r.ok) ui.toast({ title: "Exported " + path.split(/[\\/]/).pop(), description: "Saved without encryption.", icon: "download", action: U.mobile ? undefined : { label: "Show", onClick: () => api.shell.showItemInFolder(path) } });
  return r;
};

// Several files into one folder. pm keeps each file's own name and never
// replaces a file that is there. Files with their own password are left out:
// they have to be opened first.
A.mediaExportMany = async (items) => {
  const picked = await api.dialog.open({ title: "Export " + items.length + " files to a folder", directory: true });
  if (!picked || !picked.length) return { ok: false, cancelled: true };
  let done = 0;
  let failed = null;
  let last = null;
  for (const it of items) {
    const r = await mediaRun("media.export", { id: it.id, dir: picked[0] });
    if (r.ok) { done++; last = r.path; } else failed = failed || r;
  }
  const missed = items.length - done;
  ui.toast(done
    ? { title: "Exported " + U.n(done, "file"), description: missed ? U.n(missed, "file") + (failed.code === "file_locked" ? " with a password left out. Open and export those one by one." : " couldn't be exported.") : "Saved without encryption.", tone: missed ? "warning" : undefined, icon: "download", action: U.mobile || !last ? undefined : { label: "Show", onClick: () => api.shell.showItemInFolder(last) } }
    : { title: "Nothing was exported", description: failed && failed.error, tone: "danger", icon: "triangle-alert" });
  return { ok: done > 0 };
};

function mediaEvents() {
  let timer = null;
  api.on("media.changed", () => { clearTimeout(timer); timer = setTimeout(() => A.mediaList(), 120); });
  api.on("media.usage", (d) => {
    if (!d || !(Number(d.quota) > 0)) return;
    setMedia({ usage: { used: Math.max(0, Number(d.used) || 0), quota: Number(d.quota) } });
  });
  api.on("media.progress", (d) => {
    if (!d) return;
    const total = Math.max(0, Number(d.total) || 0);
    const id = String(d.id || "");
    const entry = { id, phase: d.phase === "uploading" ? "uploading" : "encrypting", done: Math.min(Math.max(0, Number(d.done) || 0), total || Infinity), total };
    const progressById = id ? Object.assign({}, S.media.progressById, { [id]: entry }) : S.media.progressById;
    setMedia({ progress: entry, progressById });
  });
  let was = null;
  listeners.add(() => { const u = S.session.unlocked; if (u === was) return; was = u; if (u) A.mediaList(); });
}
