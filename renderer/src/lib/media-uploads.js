// Adding files to the Vault. The queue lives in the store, not in the Vault
// screen, so files keep going in while you work elsewhere in the app.
import { store, setMedia, A as act } from "./store.js";
import { describe } from "./media.js";
import U from "./util.js";

// How many files pm encrypts and uploads at once.
const PARALLEL = 3;
// After one of these, nothing else in the queue can go through either.
const STOPS = ["quota_exceeded", "offline", "locked", "media_locked"];
let running = 0;

const list = () => store.get().media.uploads;
const patch = (match, p) => setMedia({ uploads: list().map((u) => (match(u) ? Object.assign({}, u, p) : u)) });
const release = (u) => { if (u.file) URL.revokeObjectURL(u.src); };

export function addFiles(files) {
  // A finished batch gives way to the next one.
  const kept = list().some((u) => u.state === "waiting" || u.state === "active") ? list() : [];
  setMedia({ uploads: kept.concat(files.map((f) => Object.assign({ id: U.uid(), state: "waiting", thumb: null, error: "", code: "" }, f))) });
  pump();
}

export function retryUploads(ids) {
  patch((u) => u.state === "failed" && (!ids || ids.includes(u.id)), { state: "waiting", error: "", code: "" });
  pump();
}

// Takes files that haven't started out of the queue.
export function dropWaiting(id) {
  list().forEach((u) => { if (u.state === "waiting" && (!id || u.id === id)) release(u); });
  setMedia({ uploads: list().filter((u) => u.state !== "waiting" || (id && u.id !== id)) });
}

export function clearUploads() {
  list().forEach((u) => { if (u.state === "failed") release(u); });
  setMedia({ uploads: [] });
}

function pump() {
  while (running < PARALLEL) {
    const next = list().find((u) => u.state === "waiting");
    if (!next) return;
    running++;
    patch((u) => u.id === next.id, { state: "active" });
    add(next).finally(() => { running--; pump(); });
  }
}

async function add(job) {
  const seen = await describe(job);
  patch((u) => u.id === job.id, { thumb: seen.thumb || null });
  const r = await act.mediaAdd(job.path, Object.assign({ id: job.id },
    job.mime ? { mime: job.mime } : {},
    seen.thumb ? { thumb: seen.thumb.slice(seen.thumb.indexOf(",") + 1) } : {},
    seen.duration > 0 && Number.isFinite(seen.duration) ? { duration: seen.duration } : {}));
  if (r.ok) { release(job); patch((u) => u.id === job.id, { state: "done" }); return; }
  const failed = { state: "failed", error: r.error, code: r.code };
  patch((u) => u.id === job.id || (STOPS.includes(r.code) && u.state === "waiting"), failed);
}
