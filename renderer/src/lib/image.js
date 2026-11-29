// Account photos: cropped to a centred square and shrunk to 256×256 JPEG of
// at most 200 KB in the renderer, before anything is sent to pm.

export const AVATAR_SIZE = 256;
export const AVATAR_MAX_BYTES = 200 * 1024;

// Bytes a base64 data URL decodes to.
export function dataUrlBytes(url) {
  const s = String(url || "");
  const i = s.indexOf(",");
  if (i < 0) return 0;
  const b64 = s.slice(i + 1);
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

// The square to cut from a w×h image so it covers the target: centred.
export function coverCrop(w, h) {
  const side = Math.min(w, h);
  return { sx: Math.round((w - side) / 2), sy: Math.round((h - side) / 2), side };
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't an image APM can read. Try a JPEG or PNG.")); };
    img.src = url;
  });
}

export async function avatarFromFile(file, size = AVATAR_SIZE, maxBytes = AVATAR_MAX_BYTES) {
  if (!file || !/^image\//.test(file.type || "")) throw new Error("Choose an image file: JPEG, PNG, HEIC or WebP.");
  const img = await loadImage(file);
  const { sx, sy, side } = coverCrop(img.naturalWidth || img.width, img.naturalHeight || img.height);
  if (!side) throw new Error("That image is empty.");
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // JPEG has no alpha: transparent PNGs go on white
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  for (const q of [0.9, 0.82, 0.74, 0.66, 0.58, 0.5, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (dataUrlBytes(url) <= maxBytes) return url;
  }
  throw new Error("That image is too detailed to fit in 200 KB. Try another photo.");
}
