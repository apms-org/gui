// Files for the Vault screen: where their bytes come from, the thumbnails
// made before they are added, and how a library is named, sorted and grouped.
// Nothing here touches the store.
import U from "./util.js";

const api = window.apm;
export const WEB = !!(api && api.mode === "web");
// The web harness has no custom protocol; scripts/web-bridge.mjs serves the
// same Range requests under /media/.
export const mediaUrl = (id) => (WEB ? "/media/" : "apm-media://item/") + encodeURIComponent(id);
export const pickedUrl = (path) => (WEB ? "/picked?path=" : "apm-media://picked/?path=") + encodeURIComponent(path);

const IMAGE = /\.(jpe?g|png|gif|webp|heic|heif|tiff?|bmp|svg|avif)$/i;
const VIDEO = /\.(mp4|m4v|mov|webm|mkv)$/i;
const AUDIO = /\.(mp3|m4a|wav|aac|flac|ogg)$/i;
export const typeOf = (name, mime) => /^video\//.test(mime || "") || VIDEO.test(name) ? "video" : /^audio\//.test(mime || "") || AUDIO.test(name) ? "audio" : /^image\//.test(mime || "") || IMAGE.test(name) ? "photo" : "file";
// Chromium can't decode these, so the viewer shows the thumbnail instead.
export const previewOnly = (it) => /^image\/(heic|heif|tiff)/.test(it.mime) || /\.(heic|heif|tiff?)$/i.test(it.fileName);

// "JPG", "MP4": the file's extension, or its MIME subtype.
export function kindLabel(it) {
  const ext = (/\.([a-z0-9]{2,5})$/i.exec(it.fileName) || [])[1] || (it.mime.split("/")[1] || "").replace(/^x-|\+.*$/g, "");
  return ext.toUpperCase().replace("JPEG", "JPG");
}

// ---- thumbnails ----

// media.add takes a base64 image of at most 96 KiB.
const THUMB_EDGE = 512;
const THUMB_MAX = 96 * 1024;
const LOAD_TIMEOUT = 8000;
// Decoding a recording holds all of it in memory.
export const WAVE_MAX = 32 * 1024 * 1024;
const WAVE_RATE = 8000;
const WAVE_BARS = 56;

function jpeg(source, w, h) {
  const k = Math.min(1, THUMB_EDGE / Math.max(w, h, 1));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, c.width, c.height);
  let q = 0.82;
  let url = c.toDataURL("image/jpeg", q);
  while (url.length * 0.75 > THUMB_MAX && q > 0.3) { q -= 0.12; url = c.toDataURL("image/jpeg", q); }
  return url;
}

function photoThumb(src) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  return img.decode().then(() => jpeg(img, img.naturalWidth, img.naturalHeight));
}

// A frame a second in (or a tenth of a short clip), and the clip's length.
function videoThumb(src) {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    const end = (fn, x) => { clearTimeout(timer); fn(x); v.removeAttribute("src"); v.load(); };
    const timer = setTimeout(() => end(reject, new Error("timeout")), LOAD_TIMEOUT);
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.preload = "auto";
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 0) * 0.1); };
    v.onseeked = () => { try { end(resolve, { thumb: jpeg(v, v.videoWidth, v.videoHeight), duration: v.duration }); } catch (e) { end(reject, e); } };
    v.onerror = () => end(reject, new Error("video"));
    v.src = src;
  });
}

// How loud each slice of a recording is, 0 to 1, and its length.
export async function wavePeaks(bytes, bars) {
  const audio = await new OfflineAudioContext(1, 1, WAVE_RATE).decodeAudioData(bytes);
  const data = audio.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / bars));
  const peaks = Array.from({ length: bars }, (_, i) => {
    let sum = 0;
    for (let j = i * step; j < (i + 1) * step && j < data.length; j++) sum += data[j] * data[j];
    return Math.sqrt(sum / step);
  });
  const top = Math.max(...peaks) || 1;
  return { peaks: peaks.map((p) => p / top), duration: audio.duration };
}

export async function readAudio(src, max) {
  const r = await fetch(src);
  if (!r.ok || Number(r.headers.get("content-length")) > max) { if (r.body) r.body.cancel(); throw new Error("too large"); }
  return r.arrayBuffer();
}

// A recording's thumbnail is its waveform, white on black. MediaTile uses it
// as a mask, so it takes the theme's color.
async function audioThumb(job) {
  const { peaks, duration } = await wavePeaks(job.file && job.file.size <= WAVE_MAX ? await job.file.arrayBuffer() : await readAudio(job.src, WAVE_MAX), WAVE_BARS);
  const c = document.createElement("canvas");
  c.width = WAVE_BARS * 8;
  c.height = 144;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  peaks.forEach((p, i) => { const h = Math.max(4, p * c.height); g.beginPath(); g.roundRect(i * 8 + 2, (c.height - h) / 2, 4, h, 2); g.fill(); });
  return { thumb: c.toDataURL("image/jpeg", 0.8), duration };
}

// The thumbnail and length for one file about to be added. {} when the file
// can't be decoded here; pm still makes a thumbnail for a JPEG or PNG.
export async function describe(job) {
  if (job.type === "file") return {};
  try {
    if (job.type === "video") return await videoThumb(job.src);
    if (job.type === "audio") return await audioThumb(job);
    return { thumb: await photoThumb(job.src) };
  } catch (e) {
    if (job.type !== "photo" || !api.files.thumbnail) return {};
    // The OS can draw some photos the page can't. Its picture may be over the limit.
    return api.files.thumbnail(job.path, THUMB_EDGE).then(async (url) => (url ? { thumb: await photoThumb(url) } : {})).catch(() => ({}));
  }
}

// Width over height of a JPEG or PNG data URL, from its header, so a tile has
// its shape before the picture is decoded.
export function thumbRatio(url) {
  const head = /^data:image\/[a-z+]+;base64,([A-Za-z0-9+/]{32,2048})/.exec(url || "");
  if (!head) return 0;
  const b = atob(head[1].slice(0, head[1].length & ~3));
  const at = (i) => b.charCodeAt(i);
  const u16 = (i) => (at(i) << 8) | at(i + 1);
  if (b.startsWith("\x89PNG")) return u16(18) / (u16(22) || 1);
  if (u16(0) !== 0xffd8) return 0;
  for (let i = 2; i + 9 < b.length && at(i) === 0xff; i += 2 + u16(i + 2)) {
    const m = at(i + 1);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return u16(i + 7) / (u16(i + 5) || 1);
  }
  return 0;
}

// ---- the library ----

export const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name" },
  { value: "size", label: "Largest first" }
];
const BY = {
  newest: (a, b) => b.addedAt - a.addedAt,
  oldest: (a, b) => a.addedAt - b.addedAt,
  name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }),
  size: (a, b) => b.size - a.size
};
export const sortFiles = (items, sort) => items.slice().sort(BY[sort] || BY.newest);

const monthOf = (ts, now) => {
  const d = new Date(ts);
  return d.toLocaleDateString("en-US", d.getFullYear() === new Date(now).getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
};
// Files in the order given, under "Today", "This week", "This month" and then
// each month by name.
export function groupByDate(items, now) {
  const groups = [];
  const at = now || Date.now();
  items.forEach((it) => {
    const near = U.group(it.addedAt, at);
    const label = near === "Earlier" && it.addedAt ? monthOf(it.addedAt, at) : near;
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(it); else groups.push({ label, items: [it] });
  });
  return groups;
}
