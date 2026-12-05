import Util from "./util.js";
const listeners = new Set();
const HASH = (location.hash || "").slice(1).toLowerCase();

const initialRoute = () => {
  const m = HASH.match(/(vault|authenticator|watchtower|history|media|settings)(?:-([a-z]+))?/);
  if (!m) return { view: "vault", filter: "all", section: "general" };
  if (m[1] === "settings") return { view: "settings", filter: "all", section: m[2] || "general" };
  return { view: m[1], filter: "all", section: "general" };
};

const U = {
  route: initialRoute(),
  selected: null,
  multi: [],
  query: "",
  dialog: null,
  toast: null,
  cmd: false,
  editing: null,
  editFocus: null,
  quick: null,
  drawer: false,
  v: 0
};
const emit = () => { U.v++; listeners.forEach((l) => l()); };

export const ui = {
  get: () => U,
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  go: (patch) => { U.drawer = false; U.route = Object.assign({}, U.route, patch); if (patch.view && patch.view !== "vault") { U.multi = []; } if (patch.filter !== undefined) { U.multi = []; U.editing = null; } emit(); },
  select: (id) => { U.selected = id; U.editing = null; emit(); },
  setMulti: (ids) => { U.multi = ids; emit(); },
  query: (q) => { U.query = q; emit(); },
  open: (name, props) => { U.dialog = { name, props: props || {}, key: Date.now() }; emit(); },
  close: () => { U.dialog = null; emit(); },
  toast: (t) => { U.toast = Object.assign({ key: Date.now() + Math.random() }, t); emit(); },
  clearToast: (key) => { if (!key || (U.toast && U.toast.key === key)) { U.toast = null; emit(); } },
  cmd: (open) => { U.cmd = open; emit(); },
  // focus: { field, generate } opens the editor at one field, with the generator open for a password.
  edit: (id, focus) => { U.editing = id; U.editFocus = id ? focus || null : null; emit(); },
  quick: (id) => { U.quick = id; emit(); },
  drawer: (open) => { U.drawer = !!open; emit(); },
  emit
};

export function useUi() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => ui.subscribe(force), []);
  return U;
}

export const HASHFLAGS = HASH;

// Phones get one pane at a time, bottom tabs and a drawer.
const PHONE_Q = typeof matchMedia === "function" ? matchMedia("(max-width: 719px)") : null;
export const isPhone = () => !!(PHONE_Q && PHONE_Q.matches);

export function usePhone() {
  const [m, setM] = React.useState(isPhone());
  React.useEffect(() => {
    if (!PHONE_Q) return;
    const f = (e) => setM(e.matches);
    PHONE_Q.addEventListener("change", f);
    return () => PHONE_Q.removeEventListener("change", f);
  }, []);
  return m;
}

// Android's back button: closes the top-most thing, then walks back to the
// vault. Returns false when there is nothing left, so the app goes to the
// background.
function pressEscape() {
  const el = document.activeElement || document.body;
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
}

export function goBack() {
  if (document.querySelector(".apm-overlay,.popover,.ctxmenu")) { pressEscape(); return true; }
  if (U.cmd) { ui.cmd(false); return true; }
  if (U.quick) { ui.quick(null); return true; }
  if (U.drawer) { ui.drawer(false); return true; }
  if (U.dialog) { ui.close(); return true; }
  if (U.editing) { pressEscape(); return true; }
  const r = U.route;
  if (isPhone() && r.view === "vault" && U.selected) { ui.select(null); return true; }
  if (isPhone() && r.view === "settings" && r.section) { ui.go({ section: null }); return true; }
  if (r.view !== "vault") { ui.go({ view: "vault", filter: "all" }); return true; }
  if (U.query) { ui.query(""); return true; }
  if (r.filter && r.filter !== "all") { ui.go({ filter: "all" }); return true; }
  return false;
}

export function openUrl(url) {
  if (!url) return;
  const href = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : "https://" + url;
  if (!/^https?:/i.test(href)) return;
  if (window.apm && window.apm.shell) window.apm.shell.openExternal(href); else window.open(href, "_blank", "noopener");
}

export async function saveFile(name, data, mime, okToast) {
  const api = window.apm;
  if (!api) return false;
  const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [])[1];
  const path = await api.dialog.save({ title: "Save " + name, defaultPath: name, filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined });
  if (!path) return false;
  const binary = typeof data === "string" && data.startsWith("data:");
  try {
    await api.files.write(path, binary ? data.slice(data.indexOf(",") + 1) : String(data), { encoding: binary ? "base64" : "utf8" });
  } catch (e) {
    ui.toast({ title: "Could not save " + name, description: e && e.message, tone: "danger" });
    return false;
  }
  const file = path.split(/[\\/]/).pop();
  ui.toast(Object.assign({ title: "Saved " + file, icon: "download" }, okToast || {}, { action: Util.mobile ? undefined : { label: "Show", onClick: () => api.shell.showItemInFolder(path) } }));
  return true;
}
