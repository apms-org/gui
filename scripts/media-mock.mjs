// A stand-in for pm's Vault methods (media.*, see the shared contract's
// "Desktop RPC") for `pnpm web --mock-sync`, so the Vault screen can be
// tried before the engine has them. Files live in memory, unencrypted.
//
// It starts with a few sample pictures (bright and dark), a short tone, a
// file with its own password ("secret") and, when ffmpeg is installed, a
// 4-second video. Drive it with POST /test/sync {action: "media", ...}:
//   lock {mode, open?}   set the Vault lock: none, master, password ("vault")
//   used {bytes}         pretend this much of the 500 MB is used
//   offline {on}         APM Cloud can't be reached: media.add fails offline
//   empty                remove every file
//   age {days: {name: n}}  pretend a file was added n days ago
//   reset                back to the samples
// Passwords "wrong" fail; the Vault password is "vault".

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const MB = 1048576;
const QUOTA = 500 * MB;
const DAY = 86400000;

function fail(code, message) { const e = new Error(message); e.code = code; throw e; }
const svg = (body, w = 1600, hgt = 1200) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}" width="${w}" height="${hgt}">${body}</svg>`);

// Landscapes drawn as SVG: two bright, two dark, one paper scan.
const SAMPLES = [
  ["Beach at noon.svg", svg('<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#cfe8ff"/><stop offset=".55" stop-color="#f6fbff"/></linearGradient></defs><rect width="1600" height="1200" fill="url(#s)"/><circle cx="1240" cy="220" r="90" fill="#fffbe6"/><path d="M0 760 C400 700 900 820 1600 740 V1200 H0z" fill="#7cc4e4"/><path d="M0 900 C500 860 1000 960 1600 900 V1200 H0z" fill="#f3e3c3"/>')],
  ["Night over the ridge.svg", svg('<defs><linearGradient id="n" x2="0" y2="1"><stop offset="0" stop-color="#05070f"/><stop offset="1" stop-color="#1b2340"/></linearGradient></defs><rect width="1600" height="1200" fill="url(#n)"/><circle cx="1180" cy="260" r="70" fill="#f4f1de"/><g fill="#fff" opacity=".8"><circle cx="200" cy="160" r="3"/><circle cx="420" cy="300" r="2"/><circle cx="760" cy="120" r="3"/><circle cx="980" cy="420" r="2"/><circle cx="1450" cy="520" r="2"/></g><path d="M0 900 L380 560 L640 820 L980 480 L1600 960 V1200 H0z" fill="#020308"/>')],
  ["Passport scan.svg", svg('<rect width="1600" height="1200" fill="#fafaf7"/><rect x="200" y="180" width="1200" height="840" rx="24" fill="#fff" stroke="#d9d7cf" stroke-width="4"/><rect x="260" y="260" width="320" height="400" rx="12" fill="#c9c4b8"/><g fill="#8b877c"><rect x="660" y="280" width="560" height="28" rx="6"/><rect x="660" y="350" width="420" height="28" rx="6"/><rect x="660" y="420" width="500" height="28" rx="6"/><rect x="660" y="490" width="300" height="28" rx="6"/></g><rect x="260" y="820" width="1080" height="40" rx="6" fill="#e3e0d6"/><rect x="260" y="890" width="1080" height="40" rx="6" fill="#e3e0d6"/>')],
  ["Forest trail.svg", svg('<rect width="1600" height="1200" fill="#1f3b2c"/><path d="M0 0 H1600 V500 C1100 420 500 560 0 470z" fill="#7fa77f"/><g fill="#0f2419"><path d="M140 1200 L300 300 L460 1200z"/><path d="M1120 1200 L1300 240 L1480 1200z"/><path d="M560 1200 L680 520 L800 1200z"/></g><path d="M700 1200 C760 900 880 820 820 600 L860 600 C960 820 900 980 1000 1200z" fill="#c8a877"/>')],
  ["Recovery sheet.svg", svg('<rect width="1600" height="1200" fill="#ffffff"/><g fill="#1b1a17" font-family="monospace" font-size="56"><text x="160" y="240">APM recovery key</text><text x="160" y="420">4F2A-9C1B-7D3E-0A55</text><text x="160" y="520">88B0-61F4-C2D9-3E70</text></g>'), "secret"],
  ["Sunset over the bay.svg", svg('<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#2b1b4a"/><stop offset=".5" stop-color="#e86a4f"/><stop offset=".62" stop-color="#ffc977"/></linearGradient></defs><rect width="1600" height="1200" fill="url(#g)"/><circle cx="800" cy="700" r="140" fill="#ffe2a8"/><rect y="740" width="1600" height="460" fill="#3a2a4f"/>')]
];

// A few seconds of a 440 Hz tone, 16-bit mono WAV.
function tone(seconds = 3, hz = 440, rate = 22050) {
  const n = seconds * rate;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / rate) * 8000 * Math.min(1, (n - i) / 2000)), 44 + i * 2);
  return b;
}

function sampleVideo() {
  try {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "apm-media-mock-")), "clip.mp4");
    execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=960x540:rate=24:duration=4", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { timeout: 20000, stdio: "ignore" });
    const thumbFile = out.replace(/\.mp4$/, ".jpg");
    execFileSync("ffmpeg", ["-loglevel", "error", "-ss", "1", "-i", out, "-frames:v", "1", "-vf", "scale=320:-1", thumbFile], { timeout: 20000, stdio: "ignore" });
    return { bytes: fs.readFileSync(out), thumb: "data:image/jpeg;base64," + fs.readFileSync(thumbFile).toString("base64") };
  } catch (e) { return null; }
}

const MIME = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", heic: "image/heic", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", aac: "audio/aac", flac: "audio/flac", ogg: "audio/ogg", pdf: "application/pdf", zip: "application/zip" };
const mimeOf = (name) => MIME[(String(name).split(".").pop() || "").toLowerCase()] || "application/octet-stream";
const typeOf = (mime) => /^video\//.test(mime) ? "video" : /^audio\//.test(mime) ? "audio" : /^image\//.test(mime) ? "photo" : "file";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createMediaMock({ broadcast, storage }) {
  let seq = 0;
  let m;
  const video = sampleVideo();
  const add = (name, bytes, o) => {
    const mime = (o && o.mime) || mimeOf(name);
    const it = { id: "m" + (++seq).toString(36) + Math.random().toString(16).slice(2, 8), type: typeOf(mime), name: name.replace(/\.[a-z0-9]+$/i, ""), fileName: name, mime, size: bytes.length, duration: (o && o.duration) || 0, addedAt: new Date(Date.now() - ((o && o.ago) || 0)).toISOString(), bytes, thumb: (o && o.thumb) || null, password: (o && o.password) || null };
    if (!it.thumb && it.type === "photo" && bytes.length < 200000) it.thumb = "data:" + mime + ";base64," + bytes.toString("base64");
    m.items.unshift(it);
    return it;
  };
  const reset = () => {
    m = { lock: { mode: "none", open: true, password: "vault" }, items: [], opened: new Set(), used: null, offline: false };
    SAMPLES.forEach(([name, bytes, password], i) => add(name, bytes, { ago: (SAMPLES.length - i) * DAY * 3, password }));
    add("Seed phrase memo.wav", tone(), { ago: DAY * 2 });
    add("Tax return 2025.pdf", Buffer.from("%PDF-1.4 sample"), { ago: DAY * 2 });
    if (video) add("Safe combination.mp4", video.bytes, { ago: DAY, thumb: video.thumb });
  };
  reset();
  const cloud = () => storage() === "cloud";
  const used = () => m.used != null ? m.used : m.items.reduce((n, x) => n + x.size, 0);
  const view = (x) => ({ id: x.id, type: x.type, name: x.name, fileName: x.fileName, mime: x.mime, size: x.size, duration: x.duration, addedAt: x.addedAt, thumb: x.password ? null : x.thumb, locked: !!x.password, remote: cloud(), space: "" });
  const gate = () => { if (m.lock.mode !== "none" && !m.lock.open) fail("media_locked", "The Vault is locked."); };
  const find = (id) => m.items.find((x) => x.id === id) || fail("not_found", "That file is gone.");
  const changed = () => broadcast("media.changed", {});

  const methods = {
    "media.list": () => {
      const open = m.lock.mode === "none" || m.lock.open;
      return { items: open ? m.items.map(view) : [], storage: storage(), usage: cloud() ? { used: used(), quota: QUOTA } : null, lock: { mode: m.lock.mode, open } };
    },
    "media.unlockGate": async (p) => {
      await sleep(p.biometric ? 700 : 300);
      if (m.lock.mode === "password" ? p.password !== m.lock.password : !p.biometric && (!p.password || p.password === "wrong")) fail("wrong_password", "That password isn't right.");
      m.lock.open = true; changed(); return { open: true };
    },
    "media.lockGate": () => { m.lock.open = false; m.opened.clear(); changed(); return {}; },
    "media.setLock": (p) => {
      if (!["none", "master", "password"].includes(p.mode)) fail("invalid", "Choose none, master or password.");
      if (!p.current || p.current === "wrong") fail("wrong_password", "That isn't your master password.");
      if (p.mode === "password") { if (!p.password) fail("invalid", "Choose a Vault password."); m.lock.password = p.password; }
      m.lock.mode = p.mode; m.lock.open = true; changed(); return {};
    },
    "media.add": async (p) => {
      gate();
      let bytes;
      try { bytes = fs.readFileSync(String(p.path || "")); } catch (e) { fail("not_found", "APM can't read that file."); }
      if (cloud() && m.offline) fail("offline", "APM can't reach APM Cloud.");
      if (cloud() && used() + bytes.length > QUOTA) fail("quota_exceeded", "Your APM Cloud storage is full.");
      const id = "pending";
      for (const phase of cloud() ? ["encrypting", "uploading"] : ["encrypting"]) {
        for (let i = 0; i <= 4; i++) { broadcast("media.progress", { id, phase, done: Math.round((bytes.length * i) / 4), total: bytes.length }); await sleep(120); }
      }
      const it = add(p.name || path.basename(String(p.path)), bytes, { mime: p.mime, duration: p.duration, thumb: p.thumb ? (/^data:/.test(p.thumb) ? p.thumb : "data:image/jpeg;base64," + p.thumb) : null, password: p.password || null });
      changed();
      return { id: it.id };
    },
    "media.read": (p) => {
      gate();
      const it = find(p.id);
      if (it.password && !m.opened.has(it.id)) fail("file_locked", "This file has its own password.");
      const offset = Math.max(0, Number(p.offset) || 0);
      const length = Math.min(8 * MB, Math.max(0, Number(p.length) || 0));
      return { data: it.bytes.subarray(offset, offset + length).toString("base64"), total: it.size, mime: it.mime };
    },
    "media.unlockFile": async (p) => { gate(); const it = find(p.id); await sleep(250); if (it.password && p.password !== it.password) fail("wrong_password", "That password isn't right."); m.opened.add(it.id); return {}; },
    "media.setFilePassword": (p) => {
      gate(); const it = find(p.id);
      if (it.password && p.current !== it.password) fail("wrong_password", "That isn't the file's current password.");
      it.password = p.password || null; m.opened.delete(it.id); changed(); return {};
    },
    "media.rename": (p) => { gate(); const it = find(p.id); const n = String(p.name || "").trim(); if (!n) fail("invalid", "Give the file a name."); it.name = n; changed(); return {}; },
    "media.delete": (p) => { gate(); find(p.id); m.items = m.items.filter((x) => x.id !== p.id); changed(); return {}; },
    "media.export": (p) => { gate(); const it = find(p.id); if (it.password && !m.opened.has(it.id)) fail("file_locked", "This file has its own password."); const to = p.dir ? path.join(String(p.dir), it.fileName) : String(p.path); fs.writeFileSync(to, it.bytes, { mode: 0o600 }); return { path: to }; }
  };

  const test = (body) => {
    const op = String(body.op || "");
    if (op === "lock") { m.lock.mode = String(body.mode || "master"); m.lock.open = !!body.open; }
    else if (op === "used") m.used = body.bytes == null ? null : Number(body.bytes);
    else if (op === "offline") m.offline = body.on !== false;
    else if (op === "empty") m.items = [];
    else if (op === "age") m.items.forEach((x) => { const d = (body.days || {})[x.name]; if (d != null) x.addedAt = new Date(Date.now() - d * DAY).toISOString(); });
    else if (op === "reset") reset();
    else fail("invalid", "Unknown media test op " + op + ".");
    changed();
    return methods["media.list"]();
  };

  return { handles: (method) => /^media\./.test(String(method || "")), call: (method, params) => (methods[method] || (() => fail("unsupported", "unknown method " + method)))(params || {}), test };
}
