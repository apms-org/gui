// On iPhone the segmented controls are native, so they get iOS Liquid Glass
// (ios/APM/NativeControls.swift). The page keeps an invisible copy of each
// in place and tells the app where it is, once per frame while it moves.
const host = window.apm && window.apm.ios && window.apm.ios.controls;
export const nativeIos = !!host;
// Inside the native app's tab bar (Watchtower and Settings tabs), or full
// screen for setup and recovery. Either way the page draws no tab bar.
export const embedded = nativeIos && window.__apmEmbedded === true;

let nextId = 1;
const live = new Map();
let raf = 0;

const box = (r) => [r.left, r.top, r.width, r.height];
const meet = (a, b) => {
  const l = Math.max(a.left, b.left), t = Math.max(a.top, b.top);
  const r = Math.min(a.right, b.right), btm = Math.min(a.bottom, b.bottom);
  return { left: l, top: t, right: Math.max(l, r), bottom: Math.max(t, btm), width: Math.max(0, r - l), height: Math.max(0, btm - t) };
};

// The panels that cut the control off when they scroll.
function clippers(el) {
  const out = [];
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.overflowX !== "visible" || s.overflowY !== "visible") out.push(n);
  }
  return out;
}

// Something drawn over the control (a dialog, a menu, the drawer) hides it,
// or the native control would sit on top of it.
function covered(el, r) {
  const y = r.top + r.height / 2;
  for (const x of [r.left + 4, r.left + r.width / 2, r.right - 4]) {
    const top = document.elementFromPoint(x, y);
    if (!top || !el.contains(top)) return true;
  }
  return false;
}

function place(s) {
  const r = s.el.getBoundingClientRect();
  let clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
  for (const n of s.clippers) clip = meet(clip, n.getBoundingClientRect());
  const seen = meet(clip, r);
  const visible = r.width > 0 && seen.width > 0 && seen.height > 0 && !covered(s.el, seen);
  const msg = Object.assign({ id: s.id, rect: box(r), clip: box(clip), visible }, s.spec);
  const key = JSON.stringify(msg);
  if (key !== s.sent) { s.sent = key; host("seg", msg); }
}

const tick = () => { if (!raf && live.size) raf = requestAnimationFrame(frame); };
function frame() {
  raf = 0;
  live.forEach(place);
  tick();
}

// Design-system hook for SegmentedControl (APM.setNativeSegments).
// spec: {options:[{label,disabled}], more:[{label}], moreLabel, index,
// morePicked, moreShare}. onPick(index, fromMore).
export const nativeSegments = {
  mount(el, spec, onPick) {
    const s = { id: "s" + nextId++, el, spec, clippers: clippers(el), sent: "" };
    s.off = window.apm.on("native.seg", (d) => { if (d && d.id === s.id) onPick(d.index, !!d.more); });
    live.set(s.id, s);
    tick();
    return {
      update(next) { s.spec = next; },
      unmount() { s.off(); live.delete(s.id); host("segOff", { id: s.id }); }
    };
  }
};


// Native controls follow the app's theme, not the iPhone's.
if (host) {
  const theme = () => host("theme", { dark: document.documentElement.getAttribute("data-theme") === "dark" });
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  theme();
}

// The app saves display preferences, since the web view keeps no storage.
export function sendPrefs(prefs) { if (host) host("prefs", prefs); }
