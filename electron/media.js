"use strict";

const fs = require("node:fs");

const SCHEME = "apm-media";
// pm answers at most 8 MiB per media.read. One 4 MiB slice is one encrypted
// chunk, so a slice never decrypts more than it returns. at least that is what I have think.s
const SLICE = 4 * 1024 * 1024;

const PRIVILEGES = { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true, bypassCSP: false };

// "bytes=a-b", "bytes=a-" or "bytes=-n" against a known total. null when the
// header is absent or asks for more than one range; false when unsatisfiable.
function parseRange(header, total) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start;
  let end;
  if (m[1] === "") {
    const n = Number(m[2]);
    if (!n) return false;
    start = Math.max(0, total - n);
    end = total - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? total - 1 : Math.min(Number(m[2]), total - 1);
  }
  if (!(start <= end) || start >= total) return false;
  return { start, end };
}

const ERROR_STATUS = { not_found: 404, file_locked: 403, media_locked: 403, locked: 403, offline: 503 };

function errorResponse(err) {
  const code = (err && err.code) || "internal";
  return new Response((err && err.message) || "Something went wrong.", { status: ERROR_STATUS[code] || 500, headers: { "content-type": "text/plain; charset=utf-8", "x-apm-error": code, "cache-control": "no-store" } });
}

function headers(o) {
  const h = { "accept-ranges": "bytes", "cache-control": "no-store", "content-type": o.mime || "application/octet-stream", "content-length": String(o.end - o.start + 1) };
  if (o.partial) h["content-range"] = "bytes " + o.start + "-" + o.end + "/" + o.total;
  if (o.origin) { h["access-control-allow-origin"] = o.origin; h["vary"] = "origin"; }
  return h;
}

// A body that asks pm for the next slice as soon as the current one is
// enqueued (1-slice read-ahead) and stops immediately if the reader cancels
// (e.g. a video seek).
function sliceStream(read, id, from, end, first) {
  let pos = from;
  let pending = first;
  let nextPromise = null;
  let nextOffset = -1;
  let closed = false;

  const prefetchNext = (offset) => {
    if (closed || offset > end || nextPromise) return;
    nextOffset = offset;
    nextPromise = Promise.resolve(read({ id, offset, length: Math.min(SLICE, end - offset + 1) }))
      .then((r) => Buffer.from(String((r && r.data) || ""), "base64"));
    // Prevent unhandled rejection if the stream is cancelled before next pull.
    nextPromise.catch(() => {});
  };

  return new ReadableStream({
    async pull(ctl) {
      try {
        let chunk = pending;
        pending = null;
        if (!chunk) {
          if (nextPromise && nextOffset === pos) {
            const p = nextPromise;
            nextPromise = null;
            nextOffset = -1;
            chunk = await p;
          } else {
            const r = await read({ id, offset: pos, length: Math.min(SLICE, end - pos + 1) });
            chunk = Buffer.from(String((r && r.data) || ""), "base64");
          }
        }
        if (!chunk.length) { closed = true; ctl.close(); return; }
        const take = chunk.subarray(0, end - pos + 1);
        pos += take.length;
        if (pos <= end) prefetchNext(pos);
        ctl.enqueue(new Uint8Array(take));
        if (pos > end) { closed = true; ctl.close(); }
      } catch (err) {
        closed = true;
        ctl.error(err);
      }
    },
    cancel() {
      closed = true;
      nextPromise = null;
    }
  });
}

// read({id, offset, length}) -> {data (base64), total, mime}
async function itemResponse({ read, id, range, origin }) {
  let first;
  let start = 0;
  try {
    // The first slice also tells us the size and type.
    const want = /^bytes=(\d+)-/.exec(String(range || ""));
    start = want ? Number(want[1]) : 0;
    first = await read({ id, offset: start, length: SLICE });
  } catch (err) {
    return errorResponse(err);
  }
  const total = Math.max(0, Number(first && first.total) || 0);
  const mime = String((first && first.mime) || "application/octet-stream");
  const r = parseRange(range, total);
  if (r === false) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + total, "cache-control": "no-store" } });
  const from = r ? r.start : 0;
  const end = r ? r.end : total - 1;
  if (total === 0) return new Response(new Uint8Array(0), { status: 200, headers: headers({ mime, start: 0, end: -1, origin }) });
  const buf = from === start ? Buffer.from(String(first.data || ""), "base64") : null;
  return new Response(sliceStream(read, id, from, end, buf), { status: r ? 206 : 200, headers: headers({ mime, start: from, end, total, partial: !!r, origin }) });
}

const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp", ".heic": "image/heic", ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg", ".flac": "audio/flac", ".aac": "audio/aac" };
const mimeOf = (p) => MIME[(String(p).match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase()] || "application/octet-stream";

// A file the open dialog approved, straight from disk (it is your own file,
// not yet encrypted).
function pickedResponse({ path, range, origin }) {
  let st;
  try { st = fs.statSync(path); } catch (err) { return errorResponse({ code: "not_found", message: "That file is gone." }); }
  if (!st.isFile()) return errorResponse({ code: "not_found", message: "That is not a file." });
  const total = st.size;
  const r = parseRange(range, total);
  if (r === false) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + total } });
  const from = r ? r.start : 0;
  const end = r ? r.end : total - 1;
  const stream = fs.createReadStream(path, { start: from, end: Math.max(from, end) });
  const body = new ReadableStream({
    start(ctl) {
      stream.on("data", (c) => ctl.enqueue(new Uint8Array(c)));
      stream.on("end", () => ctl.close());
      stream.on("error", (e) => ctl.error(e));
    },
    cancel() { stream.destroy(); }
  });
  return new Response(total ? body : new Uint8Array(0), { status: r ? 206 : 200, headers: headers({ mime: mimeOf(path), start: from, end, total, partial: !!r, origin }) });
}

// handle(request) for protocol.handle. canRead(path) says whether the open
// dialog approved a path.
function handler({ read, canRead, origin }) {
  return async (request) => {
    let url;
    try { url = new URL(request.url); } catch (err) { return errorResponse({ code: "not_found", message: "Not found" }); }
    const range = request.headers.get("range");
    if (url.host === "item") {
      const id = decodeURIComponent(url.pathname.replace(/^\//, ""));
      if (!id) return errorResponse({ code: "not_found", message: "Not found" });
      return itemResponse({ read, id, range, origin });
    }
    if (url.host === "picked") {
      const p = url.searchParams.get("path") || "";
      if (!canRead(p)) return errorResponse({ code: "locked", message: "APM can only show a file you picked." });
      return pickedResponse({ path: p, range, origin });
    }
    return errorResponse({ code: "not_found", message: "Not found" });
  };
}

module.exports = { SCHEME, SLICE, PRIVILEGES, parseRange, itemResponse, pickedResponse, handler, mimeOf };
