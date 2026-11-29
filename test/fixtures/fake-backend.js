"use strict";

const fs = require("node:fs");

const out = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
const marker = process.env.FAKE_CRASH_MARKER;
let buffer = "";
let unlocked = false;
const bridge = { pending: null, lastSeen: null };
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const pick = (n, set) => Array.from({ length: n }, () => set[Math.floor(Math.random() * set.length)]).join("");
const bridgeInfo = () => ({ token: "f".repeat(64), port: 41517, running: true, lastSeen: bridge.lastSeen, pair: bridge.pending });
// MCP settings exist once a test turns them on (test.mcpOn), like a pm that has them.
const mcp = { policy: null, assistants: [{ id: "a1", name: "Claude Code", perms: ["list_vault"], bypass: "ask", bypassUntil: 0 }] };
const snapshot = () => ({ meta: { name: "Fake vault", path: "/tmp/x.dat" }, items: [], bridge: bridgeInfo(), mcp: mcp.policy ? { policy: mcp.policy, assistants: mcp.assistants, tx: [] } : { assistants: [{ id: "a1", name: "Claude Code", perms: ["list_vault"] }], tx: [{ id: "t1", op: "add_entry", status: "pending" }] } });

const acct = { signedIn: false, email: "", status: "approved", verify: false, keys: false, cloudOnly: false, resent: 0, enabled: true, last: null, profile: { name: "", image: null }, lastProfile: null, devices: [{ id: "me", name: "MacBook Pro", platform: "darwin", status: "approved", lastSeen: "2030-01-01T00:00:00Z" }] };
const acctStatus = () => acct.signedIn
  ? { signedIn: true, email: acct.email, cloudOnly: acct.cloudOnly, device: { id: "me", name: "MacBook Pro", status: acct.status, words: acct.status === "pending" ? "harbor velvet candle orbit" : undefined }, needsEmailVerification: acct.verify, keysChanged: acct.keys || undefined, profile: acct.profile, sync: { enabled: acct.enabled, state: acct.enabled ? "idle" : "off", lastSync: 1893456000000 }, server: "https://apm.example" }
  : { signedIn: false, sync: { enabled: false, state: "off" }, server: "https://apm.example" };

process.stderr.write("fake backend ready " + process.argv.slice(2).join(" ") + "\n");

function handle(msg) {
  const { id, method, params } = msg;
  if (method === "app.hello") return out({ id, result: { backend: "fake", args: process.argv.slice(2), desktop: process.env.APM_DESKTOP || "" } });
  if (method === "echo") return out({ id, result: params });
  if (method === "fail") return out({ id, error: { code: params.code || "invalid", message: params.message || "failed", data: params.data } });
  if (method === "emit") {
    out({ event: params.event, data: params.data });
    return out({ id, result: true });
  }
  if (method === "split") {
    const frame = JSON.stringify({ id, result: { text: params.text } }) + "\n";
    const cut = Math.floor(frame.length / 2);
    process.stdout.write(frame.slice(0, cut));
    setTimeout(() => process.stdout.write(frame.slice(cut)), 30);
    return;
  }
  if (method === "big") return out({ id, result: { data: "x".repeat(params.size) } });
  if (method === "slow") return setTimeout(() => out({ id, result: "late" }), params.ms);
  if (method === "noise") {
    process.stdout.write("not json at all\n");
    return out({ id, result: "ok" });
  }
  if (method === "vault.status") return out({ id, result: { exists: true, unlocked, path: "/tmp/x.dat" } });
  if (method === "vault.snapshot") return unlocked ? out({ id, result: { snapshot: snapshot() } }) : out({ id, error: { code: "locked", message: "The vault is locked." } });
  if (method === "vault.lock") {
    unlocked = false;
    return out({ id, result: { ok: true } });
  }
  if (method === "bridge.info") return out({ id, result: bridgeInfo() });
  if (method === "bridge.pairRespond") {
    const p = bridge.pending;
    if (!p || p.id !== params.id) return out({ id, error: { code: "not_found", message: "That pairing request is gone. Choose Connect in the extension again." } });
    const status = params.allow ? "approved" : "denied";
    bridge.pending = null;
    out({ event: "bridge.pairDone", data: { id: p.id, status } });
    return out({ id, result: { ok: true, status } });
  }
  if (method === "test.pairStart") {
    if (bridge.pending) out({ event: "bridge.pairDone", data: { id: bridge.pending.id, status: "cancelled" } });
    bridge.pending = { id: pick(16, "0123456789abcdef"), code: pick(6, ALPHABET), client: params.client || "", expires: Date.now() + 120000 };
    out({ event: "bridge.pair", data: bridge.pending });
    return out({ id, result: bridge.pending });
  }
  if (method === "test.activity") {
    bridge.lastSeen = { ts: Date.now(), client: params.client || "", origin: "chrome-extension://fake" };
    out({ event: "bridge.activity", data: { ts: bridge.lastSeen.ts, client: bridge.lastSeen.client } });
    return out({ id, result: bridge.lastSeen });
  }
  if (method === "test.browserUnlock") {
    unlocked = true;
    out({ event: "vault.unlocked", data: { snapshot: snapshot(), via: params.via || "browser" } });
    return out({ id, result: { ok: true } });
  }
  if (method === "test.browserLock") {
    unlocked = false;
    out({ event: "vault.locked", data: { reason: "Locked from the browser" } });
    return out({ id, result: { ok: true } });
  }
  if (method === "test.mcpOn") {
    mcp.policy = { paused: false, approveWith: "any", expiryMinutes: 15, newAssistants: "ask", askBeforeSecrets: false, defaultPerms: ["list_vault", "search_vault"] };
    return out({ id, result: { ok: true } });
  }
  if (method === "mcp.policy.set" && mcp.policy) {
    if (params.expiryMinutes != null && ![5, 15, 30, 60].includes(params.expiryMinutes)) return out({ id, error: { code: "invalid", message: "Expiry must be 5, 15, 30 or 60 minutes." } });
    Object.assign(mcp.policy, params);
    return out({ id, result: { policy: mcp.policy, snapshot: snapshot() } });
  }
  if (method === "mcp.assistant.bypass" && mcp.policy) {
    const a = mcp.assistants.find((x) => x.id === params.id);
    if (!a) return out({ id, error: { code: "not_found", message: "That assistant is no longer allowed." } });
    a.bypass = params.mode === "always" ? "always" : "ask";
    a.bypassUntil = params.mode === "hour" ? Date.now() + 3600000 : 0;
    return out({ id, result: { assistant: a, snapshot: snapshot() } });
  }
  // APM Sync (server/api/PROTOCOL.md, "Desktop RPC").
  if (method === "account.status") return out({ id, result: acctStatus() });
  if (method === "account.signIn" || method === "account.signUp") {
    if (params.email === "other@example.com") return out({ id, error: { code: "wrong_password", message: "This account uses a different master password." } });
    if (params.email === "noauth@example.com") return out({ id, error: { code: "unsupported", message: "APM Sync sign-in is not set up in this build. Set APM_AUTH_URL to your Neon Auth URL." } });
    Object.assign(acct, { signedIn: true, email: params.email, cloudOnly: method === "account.signUp" ? !!params.cloudOnly : false, status: method === "account.signUp" ? "approved" : "pending", verify: method === "account.signUp" });
    return out({ id, result: acctStatus() });
  }
  if (method === "account.signOut" || method === "account.delete") { Object.assign(acct, { signedIn: false, email: "", cloudOnly: false, status: "approved", verify: false }); return out({ id, result: acctStatus() }); }
  if (method === "account.updatePassword") { if (params.password === "bad") return out({ id, error: { code: "wrong_password", message: "wrong" } }); acct.keys = false; return out({ id, result: acctStatus() }); }
  if (method === "account.verifyEmail") { if (params.code !== "123456") return out({ id, error: { code: "invalid_code", message: "That code isn't right." } }); acct.verify = false; return out({ id, result: acctStatus() }); }
  if (method === "account.resendVerification") { if (acct.resent++) return out({ id, error: { code: "rate_limited", message: "Too many codes.", data: { retryAfter: 42 } } }); return out({ id, result: {} }); }
  if (method === "account.signInNew") { unlocked = true; Object.assign(acct, { signedIn: true, email: params.email, status: "approved" }); return out({ id, result: Object.assign(acctStatus(), { snapshot: snapshot() }) }); }
  if (method === "test.keysFlag") { acct.keys = true; return out({ id, result: true }); }
  if (method === "account.updateProfile") { acct.lastProfile = params; if (params.name !== undefined) acct.profile.name = params.name; if (params.image !== undefined) acct.profile.image = params.image; return out({ id, result: acctStatus() }); }
  if (method === "test.lastProfile") return out({ id, result: acct.lastProfile || null });
  if (method === "link.redeem" || method === "device.verify") {
    acct.last = { method, params };
    if (params.code === "000000" || params.code === "BAD") return out({ id, error: { code: "invalid_code", message: "That code isn't right. 4 tries left." } });
    acct.status = "approved";
    return out({ id, result: { status: acctStatus() } });
  }
  if (method === "test.lastRedeem") return out({ id, result: acct.last || null });
  if (method === "link.create") return out({ id, result: { payload: "apm-link:1:bWF5YUBleGFtcGxlLmNvbQ:K7PM2QX9", code: "K7PM2QX9", expiresAt: 1893456600000 } });
  if (method === "devices.list") return out({ id, result: { devices: acct.devices } });
  if (method === "devices.approve" || method === "devices.deny" || method === "devices.revoke") {
    const d = acct.devices.find((x) => x.id === params.id);
    if (!d) return out({ id, error: { code: "not_found", message: "That device is no longer waiting." } });
    if (method === "devices.approve") d.status = "approved"; else acct.devices = acct.devices.filter((x) => x !== d);
    return out({ id, result: method === "devices.approve" ? { device: d } : {} });
  }
  if (method === "test.addDevice") { acct.devices.push(params); return out({ id, result: true }); }
  if (method === "sync.setEnabled") { acct.enabled = !!params.enabled; return out({ id, result: acctStatus() }); }
  if (method === "crash") {
    if (marker) fs.appendFileSync(marker, "crash\n");
    process.exit(3);
  }
  out({ id, error: { code: "unsupported", message: "unknown method " + method } });
}

process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let nl = buffer.indexOf("\n");
  while (nl !== -1) {
    const line = buffer.slice(0, nl);
    buffer = buffer.slice(nl + 1);
    if (line.trim()) handle(JSON.parse(line));
    nl = buffer.indexOf("\n");
  }
});
process.stdin.on("end", () => process.exit(0));
