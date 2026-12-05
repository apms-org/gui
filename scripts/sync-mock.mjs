import { createMediaMock } from "./media-mock.mjs";

// A stand-in for pm's APM Sync methods (server/api/PROTOCOL.md, "Desktop RPC")
// for `npm run web -- --mock-sync`, so every account and device state can be
// tried before the engine has them. Nothing here talks to a server.
//
// Drive it with POST /test/sync {action, ...}:
//   signin {email?}      signed in and approved, with 3 other devices
//   pendingSelf          this device waits for approval (shows its 4 words)
//   approve              approve this device (as if another device did)
//   pending {name?, platform?}  another device asks to join (device.pending)
//   keys                 the master password changed elsewhere (keys.changed)
//   state {state, error?}  sync state: idle, syncing, offline, error, off
//   verify               the account's email is verified
//   reset                signed out, nothing stored
//   progress {phase, done, total}  hold a sync at that point
//   profile {name?, image?}  set the account's profile (a sample photo by default)
//   converted            show the one-time "moved to APM Cloud" notice
//   media {op, ...}      the Vault (scripts/media-mock.mjs)
// Fixed answers: link code "BAD" and email codes other than 123456 fail
// (111111 has expired), a second resend within 30s is rate limited,
// passwords "wrong" fail, an email starting with "other" uses a different
// master password.

const WORDS = ["harbor", "velvet", "candle", "orbit", "maple", "quartz", "lantern", "meadow", "copper", "willow", "ember", "falcon", "glacier", "saddle", "tundra", "violet"];
const pick = () => [0, 1, 2, 3].map(() => WORDS[Math.floor(Math.random() * WORDS.length)]);
const id = () => "d" + Math.random().toString(16).slice(2, 10);
const iso = (ms) => new Date(ms).toISOString();
// Also the recovery passkey registration, so its wait and Cancel can be tried
// without pm opening a browser.
const SYNC_METHOD = /^(account|devices|link|device|sync)\.|^recovery\.passkey\.(register|cancel)$/;
// A stand-in profile photo (an SVG portrait), for captures.
const SAMPLE_PHOTO = "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#d7c6b4"/><circle cx="32" cy="25" r="12" fill="#6b4f3a"/><rect x="11" y="41" width="42" height="32" rx="16" fill="#3e5c76"/></svg>').toString("base64");

function fail(code, message, data) { const e = new Error(message); e.code = code; if (data) e.data = data; throw e; }

export function createSyncMock({ broadcast, backend }) {
  const me = { id: id(), name: "MacBook Pro", platform: "darwin" };
  let s;
  let waiters = [];
  const reset = () => {
    s = { signedIn: false, notice: null, email: "", status: "approved", words: [], needsEmailVerification: false, keysChanged: false, resentAt: 0, profile: { name: "", image: null }, progress: null, sync: { enabled: true, state: "idle", lastSync: 0, error: "" }, devices: [] };
    waiters.forEach((w) => w.reject(Object.assign(new Error("Signed out."), { code: "cancelled" })));
    waiters = [];
  };
  reset();
  const media = createMediaMock({ broadcast, storage: () => (s.signedIn ? "cloud" : "local") });
  const status = () => s.signedIn
    ? { signedIn: true, storage: "cloud", offlineCopy: s.status === "approved", convertedNotice: s.notice || undefined, email: s.email, device: Object.assign({}, me, { status: s.status }, s.status === "pending" ? { words: s.words } : {}), needsEmailVerification: s.needsEmailVerification || undefined, keysChanged: s.keysChanged || undefined, profile: s.profile, sync: { enabled: s.sync.enabled, state: s.sync.enabled && s.status === "approved" && !s.needsEmailVerification ? s.sync.state : "off", lastSync: s.sync.lastSync || undefined, error: s.sync.error || undefined, progress: s.sync.state === "syncing" && s.progress ? s.progress : undefined }, server: "https://apm.aaravmaloo.dpdns.org" }
    : { signedIn: false, storage: "local", sync: { enabled: false, state: "off" }, server: "https://apm.aaravmaloo.dpdns.org" };
  const changed = () => broadcast("account.changed", { status: status() });
  const syncChanged = () => broadcast("sync.changed", { status: status() });
  const sampleDevices = () => {
    const now = Date.now();
    return [
      { id: me.id, name: me.name, platform: me.platform, status: "approved", createdAt: iso(now - 86400000 * 40), lastSeen: iso(now) },
      { id: id(), name: "Maya’s iPhone", platform: "ios", status: "approved", createdAt: iso(now - 86400000 * 30), lastSeen: iso(now - 120000) },
      { id: id(), name: "Work desktop", platform: "windows", status: "approved", createdAt: iso(now - 86400000 * 12), lastSeen: iso(now - 86400000 * 3) }
    ];
  };
  const signIn = (email, approved) => {
    s.signedIn = true; s.email = email; s.status = approved ? "approved" : "pending"; s.words = approved ? [] : pick();
    s.sync = { enabled: true, state: approved ? "idle" : "off", lastSync: approved ? Date.now() - 120000 : 0, error: "" };
    s.devices = sampleDevices();
    if (!approved) s.devices = s.devices.filter((d) => d.id !== me.id);
  };
  const approveSelf = () => {
    if (!s.signedIn || s.status !== "pending") return false;
    s.status = "approved"; s.words = [];
    s.devices.unshift({ id: me.id, name: me.name, platform: me.platform, status: "approved", createdAt: iso(Date.now()), lastSeen: iso(Date.now()) });
    s.sync = { enabled: true, state: "syncing", lastSync: 0, error: "" };
    changed();
    const w = waiters; waiters = []; w.forEach((x) => x.resolve());
    runSync(480, 0);
    return true;
  };
  // A sync with progress: pull `pull` records, then push `push`, ticking
  // sync.changed like pm does. A total of 0 stays unknown for the first tick.
  let syncTimer = null;
  let passkeyWait = null;
  const runSync = (pull, push, after) => {
    clearInterval(syncTimer);
    s.sync.state = "syncing"; s.sync.error = "";
    s.progress = { phase: "pull", done: 0, total: 0 };
    syncChanged();
    const steps = [];
    for (let d = 0; d <= pull; d += Math.max(1, Math.ceil(pull / 12))) steps.push({ phase: "pull", done: d, total: pull });
    if (pull) steps.push({ phase: "pull", done: pull, total: pull });
    for (let d = 1; d <= push; d++) steps.push({ phase: "push", done: d, total: push });
    let i = 0;
    syncTimer = setInterval(() => {
      if (!s.signedIn || s.sync.state !== "syncing") { clearInterval(syncTimer); return; }
      if (i < steps.length) { s.progress = steps[i++]; syncChanged(); return; }
      clearInterval(syncTimer); s.progress = null; s.sync.state = "idle"; s.sync.lastSync = Date.now(); syncChanged(); if (after) after();
    }, 160);
  };
  const checkEmail = (email) => { const e = String(email || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) fail("invalid", "Enter an email address like you@example.com."); return e; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const methods = {
    "account.status": () => status(),
    "account.signUp": (p) => { const e = checkEmail(p.email); signIn(e, true); s.needsEmailVerification = true; s.devices = s.devices.slice(0, 1); return status(); },
    "account.signIn": async (p) => {
      const e = checkEmail(p.email);
      await sleep(600);
      if (e.startsWith("other")) fail("wrong_password", "This account uses a different master password.");
      signIn(e, e.startsWith("first"));
      return status();
    },
    "account.signInNew": async (p) => {
      const e = checkEmail(p.email);
      await sleep(900);
      if (p.password === "wrong") fail("wrong_password", "That email or master password isn't right.");
      signIn(e, false);
      changed();
      await new Promise((resolve, reject) => waiters.push({ resolve, reject }));
      await sleep(1800);
      await backend.call("vault.setup", { password: p.password, name: "Personal vault", profile: "standard", custom: null, cipher: "AES-256-GCM", spaces: [], touchId: false, alerts: false, alertEmail: "" });
      for (const [name, user] of [["GitHub", "maya"], ["Stripe", "maya@example.com"], ["Linear", "maya@example.com"]]) {
        await backend.call("item.add", { type: "password", space: "", f: { name, username: user, password: "correct-horse-" + name.toLowerCase(), website: name.toLowerCase() + ".com" }, fav: false }).catch(() => {});
      }
      s.sync = { enabled: true, state: "idle", lastSync: Date.now(), error: "" };
      syncChanged();
      const snap = await backend.call("vault.snapshot", {}).catch(() => null);
      return Object.assign(status(), snap && snap.snapshot ? { snapshot: snap.snapshot } : {});
    },
    "account.signOut": () => { reset(); return status(); },
    "account.delete": async () => {
      const files = 7;
      for (let i = 0; i <= files; i++) { broadcast("account.delete.progress", { phase: "downloading", done: i, total: files }); await sleep(260); }
      broadcast("account.delete.progress", { phase: "writing", done: 0, total: 0 }); await sleep(500);
      reset(); broadcast("media.changed", {}); return status();
    },
    "account.dismissNotice": () => { s.notice = null; return status(); },
    "account.updatePassword": (p) => { if (p.password === "wrong") fail("wrong_password", "That isn't the new master password."); s.keysChanged = false; s.sync.state = "idle"; s.sync.lastSync = Date.now(); return status(); },
    "account.verifyEmail": async (p) => { await sleep(500); if (p.code === "111111") fail("code_expired", "That code expired. Send a new one."); if (p.code !== "123456") fail("invalid_code", "That code isn't right. Check the email and try again."); s.needsEmailVerification = false; s.sync.lastSync = Date.now(); return status(); },
    "account.resendVerification": async () => { await sleep(300); const wait = 30000 - (Date.now() - s.resentAt); if (s.resentAt && wait > 0) fail("rate_limited", "Too many codes. Try again in " + Math.ceil(wait / 1000) + "s.", { retryAfter: Math.ceil(wait / 1000) }); s.resentAt = Date.now(); return {}; },
    "devices.list": () => { if (!s.signedIn || s.status !== "approved") fail("device_pending", "This device isn't approved yet."); return { devices: s.devices }; },
    "devices.approve": (p) => { const d = s.devices.find((x) => x.id === p.id); if (!d) fail("not_found", "That device is no longer waiting."); d.status = "approved"; d.lastSeen = iso(Date.now()); return { device: d }; },
    "devices.deny": (p) => { if (!s.devices.some((x) => x.id === p.id)) fail("not_found", "That device is no longer waiting."); s.devices = s.devices.filter((x) => x.id !== p.id); return {}; },
    "devices.revoke": (p) => { if (!s.devices.some((x) => x.id === p.id)) fail("not_found", "That device is gone already."); s.devices = s.devices.filter((x) => x.id !== p.id); return {}; },
    "link.create": () => { if (!s.signedIn || s.status !== "approved") fail("device_pending", "Only an approved device can link another one."); const code = Array.from({ length: 8 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join(""); return { payload: "apm-link:1:" + Buffer.from(s.email).toString("base64url") + ":" + code, code, expiresAt: Date.now() + 600000 }; },
    "link.redeem": async (p) => { await sleep(500); const code = p.code || String(p.payload || "").split(":").pop(); if (!code || code.toUpperCase() === "BAD") fail("invalid_code", "That link code isn't valid. Make a new one on your other device."); approveSelf(); return status(); },
    "device.emailCode": async () => { await sleep(400); return {}; },
    "device.verify": async (p) => { await sleep(500); if (p.code !== "123456") fail("invalid_code", "That code isn't right. 4 tries left."); approveSelf(); return status(); },
    "recovery.passkey.register": () => new Promise((resolve, reject) => { passkeyWait = () => reject(Object.assign(new Error("Passkey registration was cancelled."), { code: "cancelled" })); }),
    "recovery.passkey.cancel": () => { if (passkeyWait) { passkeyWait(); passkeyWait = null; } return {}; },
    "sync.now": () => { if (!s.sync.enabled) return status(); runSync(24, 3); return status(); },
    "account.updateProfile": (p) => {
      if (!s.signedIn) fail("not_signed_in", "This vault is not signed in to APM Sync.");
      if (p.name !== undefined) s.profile.name = String(p.name || "").trim().slice(0, 80);
      if (p.image !== undefined) { if (p.image !== null && !/^data:image\/(jpeg|webp|png);base64,/.test(String(p.image))) fail("invalid", "The photo must be a JPEG, WebP or PNG."); if (p.image && String(p.image).length > 280000) fail("invalid", "The photo is larger than 200 KB."); s.profile.image = p.image; }
      return status();
    },
    "sync.setEnabled": (p) => { s.sync.enabled = !!p.enabled; s.sync.state = s.sync.enabled ? "idle" : "off"; s.sync.error = ""; if (s.sync.enabled) s.sync.lastSync = Date.now(); return status(); }
  };

  const test = (body) => {
    const a = String(body.action || "");
    if (a === "reset") { reset(); changed(); }
    else if (a === "signin") { signIn(String(body.email || "maya@example.com"), true); changed(); }
    else if (a === "pendingSelf") { signIn(String(body.email || "maya@example.com"), false); changed(); }
    else if (a === "approve") approveSelf();
    else if (a === "verify") { s.needsEmailVerification = false; changed(); }
    else if (a === "keys") { s.keysChanged = true; broadcast("keys.changed", { version: 2 }); }
    else if (a === "progress") { clearInterval(syncTimer); s.sync.state = "syncing"; s.progress = { phase: String(body.phase || "pull"), done: Number(body.done) || 0, total: Number(body.total) || 0 }; syncChanged(); }
    else if (a === "converted") { s.notice = "This Mac used to keep vault.dat next to the cloud copy. Your vault and its 9 Vault files are in APM Cloud now, with an encrypted offline copy here."; changed(); }
    else if (a === "media") return media.test(body);
    else if (a === "profile") { s.profile = { name: String(body.name == null ? "Maya Lee" : body.name), image: body.image === undefined ? SAMPLE_PHOTO : body.image }; changed(); }
    else if (a === "state") { s.sync.state = String(body.state || "idle"); s.sync.error = String(body.error || ""); if (s.sync.state === "off") s.sync.enabled = false; syncChanged(); }
    else if (a === "pending") {
      const d = { id: id(), name: String(body.name || "Maya’s Pixel"), platform: String(body.platform || "android"), status: "pending", words: pick(), createdAt: iso(Date.now() - 20000), lastSeen: iso(Date.now()) };
      s.devices.push(d);
      broadcast("device.pending", { device: d });
      return d;
    } else fail("invalid", "Unknown sync test action " + a + ".");
    return status();
  };

  return {
    handles: (method) => SYNC_METHOD.test(String(method || "")) || media.handles(method),
    call: async (method, params) => { if (media.handles(method)) return media.call(method, params); const fn = methods[method]; if (!fn) fail("unsupported", "unknown method " + method); return fn(params || {}); },
    test
  };
}
