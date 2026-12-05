import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act, store, NEWER_VAULT } from "../lib/store.js";
import { getType, titleOf, subOf, TYPES, primaryValue, isSecretKind } from "../lib/types.js";
import { ui, useUi, openUrl, usePhone, goBack } from "../lib/ui.js";
import { wt, useWt, attention } from "../lib/watchtower.js";
import { nativeIos, embedded } from "../lib/native-ios.js";
import { Vault, TypeNav, visibleItems } from "./vault.jsx";
import { SpaceSwitcher } from "./spaces.jsx";
import { DialogHost } from "./dialogs.jsx";
import { Authenticator } from "./authenticator.jsx";
import { Watchtower } from "./watchtower.jsx";
import { History } from "./history.jsx";
import { Media } from "./media.jsx";
import { Settings } from "../settings/settings.jsx";
import { copied } from "./fields.jsx";
import { linkedTotp } from "./detail.jsx";
import { iconFor, useIcons } from "../lib/icons.js";
import { SidebarSync, SidebarSignIns } from "./sync.jsx";
import * as K from "../lib/keys.js";

const cx = U.cx;


function Sidebar({ theme, onTheme, phone }) {
  const disk = useStore((s) => s.disk);
  const prefs = useStore((s) => s.prefs);
  const session = useStore((s) => s.session);
  const u = useUi();
  const [collapsed, setCollapsed] = React.useState(true);
  const r = u.route;
  const space = prefs.space ?? "all";
  const within = (i) => space === "all" || (i.space || "") === space;
  const pick = (filter) => { ui.go({ view: "vault", filter }); ui.query(""); };
  const pendingAi = disk.mcp.tx.filter((t) => t.status === "pending").length;
  const watch = attention(useWt());
  const media = useStore((s) => s.media);
  return (
    <aside className="side" aria-label="Sidebar">
      <div className="side-top drag">
        <div className="nodrag side-top-actions">
          <A.IconButton icon={theme === "dark" ? "sun" : "moon"} label={theme === "dark" ? "Light theme" : "Dark theme"} onClick={onTheme} />
          {phone ? <A.IconButton icon="x" label="Close menu" onClick={() => ui.drawer(false)} />
            : <A.IconButton icon="panel-left" label="Hide sidebar" kbd={K.kbd("toggle-sidebar", prefs.keys)} onClick={() => store.savePrefs({ sidebar: false })} />}
        </div>
      </div>
      <div className="side-scroll">
        <SpaceSwitcher />
        <button type="button" className="side-search" onClick={() => { ui.drawer(false); ui.cmd(true); }}><A.Icon name="search" size={15} /><span>Search</span>{!phone && K.kbd("search", prefs.keys) && <A.Kbd keys={K.kbd("search", prefs.keys)} />}</button>
        <nav className="side-group" aria-label="Library">
          <A.NavItem icon="layers" label="All items" count={disk.items.filter(within).length} active={r.view === "vault" && r.filter === "all"} onClick={() => pick("all")} />
          <A.NavItem icon="star" label="Favorites" count={disk.items.filter((i) => i.fav && within(i)).length} active={r.view === "vault" && r.filter === "fav"} onClick={() => pick("fav")} />
          <A.NavItem icon="timer" label="Authenticator" count={disk.items.filter((i) => (i.type === "totp" || (i.type === "password" && i.f.totp)) && within(i)).length} active={r.view === "authenticator"} onClick={() => ui.go({ view: "authenticator" })} />
          {media.supported && <A.NavItem icon="images" label="Vault" count={media.lock.open ? media.items.length : null} active={r.view === "media"} onClick={() => ui.go({ view: "media" })} />}
          <A.NavItem icon="radar" label="Watchtower" badge={watch.count ? { tone: watch.critical ? "danger" : "warning", text: String(watch.count) } : null} dot={watch.activity ? { tone: watch.activityCritical ? "danger" : "warning", label: U.n(watch.activity, "activity event") + " to review" } : null} count={watch.count || watch.activity ? null : 0} active={r.view === "watchtower"} onClick={() => ui.go({ view: "watchtower" })} />
          <A.NavItem icon="history" label="History" active={r.view === "history"} onClick={() => ui.go({ view: "history" })} />
        </nav>
        <TypeNav filter={r.view === "vault" ? r.filter : ""} disk={disk} space={space} onPick={pick} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      </div>
      <div className="side-foot">
        {pendingAi > 0 && <button type="button" className="side-alert" onClick={() => ui.go({ view: "settings", section: "ai" })}><A.Icon name="bot" size={14} /><span><b>{pendingAi} AI request{pendingAi === 1 ? "" : "s"}</b> waiting for approval</span><A.Icon name="chevron-right" size={13} /></button>}
        {disk.newerFormat ? <div className="side-alert is-ro" role="status"><A.Icon name="eye" size={14} /><span><b>Read-only.</b> {NEWER_VAULT}</span></div>
          : session.readonly && <div className="side-alert is-ro"><A.Icon name="eye" size={14} /><span><b>Read-only</b>{session.readonlyUntil ? " until " + new Date(session.readonlyUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""}</span></div>}
        <SidebarSignIns />
        <SidebarSync onOpen={() => ui.go({ view: "settings", section: "account" })} />
        <A.NavItem icon="trash-2" label="Trash" count={disk.trash.filter(within).length} active={r.view === "vault" && r.filter === "trash"} onClick={() => pick("trash")} />
        <A.NavItem icon="settings" label="Settings" kbd={phone ? undefined : K.kbd("settings", prefs.keys)} active={r.view === "settings"} onClick={() => ui.go({ view: "settings", section: phone ? null : r.section })} />
        <A.NavItem icon="lock" label="Lock vault" kbd={phone ? undefined : K.kbd("lock", prefs.keys)} onClick={() => { ui.drawer(false); act.lock("manual"); }} />
      </div>
    </aside>
  );
}
const TABS = [
  { view: "vault", icon: "layers", label: "Vault" },
  { view: "authenticator", icon: "timer", label: "Codes" },
  { view: "media", icon: "images", label: "Media" },
  { view: "watchtower", icon: "radar", label: "Watchtower" },
  { view: "settings", icon: "settings", label: "Settings" }
];

function pickTab(v, view) {
  if (v === "vault") { ui.go({ view: "vault", filter: view === "vault" ? "all" : ui.get().route.filter || "all" }); ui.select(null); return; }
  if (v === "settings") { ui.go({ view: "settings", section: null }); return; }
  ui.go({ view: v });
}

function TabBar({ view }) {
  const watch = attention(useWt());
  const hasMedia = useStore((s) => !!s.media.supported);
  const pick = (v) => pickTab(v, view);
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.filter((t) => t.view !== "media" || hasMedia).map((t) => (
        <button key={t.view} type="button" className={cx("tab", view === t.view && "is-active")} aria-current={view === t.view ? "page" : undefined} onClick={() => pick(t.view)}>
          <span className="tab-icon"><A.Icon name={t.icon} size={22} />{t.view === "watchtower" && watch.count > 0 && <i className={cx("tab-badge", watch.critical && "is-danger")}>{watch.count > 99 ? "99+" : watch.count}</i>}</span>
          <span className="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

function CommandHost({ disk, onTheme }) {
  const u = useUi();
  useIcons();
  if (!u.cmd) return null;
  const keys = store.get().prefs.keys;
  const openItem = (i) => { ui.go({ view: "vault", filter: "all" }); ui.query(""); ui.select(i.id); };
  const items = disk.items.slice().sort((a, b) => (b.fav - a.fav) || (b.used - a.used)).map((i) => ({ id: i.id, label: titleOf(i), hint: subOf(i) || getType(i.type).label, keywords: getType(i.type).label + " " + (i.space || ""), tile: i.type === "password" ? { name: titleOf(i), src: iconFor(i) } : { icon: getType(i.type).icon, src: iconFor(i) }, onSelect: () => openItem(i) }));
  const copies = disk.items.filter((i) => getType(i.type).primary && primaryValue(i)).slice(0, 60).map((i) => ({ id: "c" + i.id, label: "Copy " + (getType(i.type).fields.find((x) => x.key === getType(i.type).primary) || {}).label.toLowerCase() + ": " + titleOf(i), icon: "copy", keywords: "copy " + titleOf(i), onSelect: () => { copied((getType(i.type).fields.find((x) => x.key === getType(i.type).primary) || {}).label || "secret", primaryValue(i), true, disk.settings.clipboard); act.used(i.id); } }));
  const nav = [
    { label: "All items", icon: "layers", onSelect: () => ui.go({ view: "vault", filter: "all" }) },
    { label: "Favorites", icon: "star", onSelect: () => ui.go({ view: "vault", filter: "fav" }) },
    { label: "Authenticator", icon: "timer", kbd: K.kbdAt("view", 1, keys), onSelect: () => ui.go({ view: "authenticator" }) },
    { label: "Watchtower", icon: "radar", kbd: K.kbdAt("view", 2, keys), onSelect: () => ui.go({ view: "watchtower", tab: "findings" }) },
    { label: "Watchtower activity", icon: "activity", keywords: "unusual activity failed unlocks anomaly events", onSelect: () => ui.go({ view: "watchtower", tab: "activity" }) },
    { label: "Trust scores", icon: "gauge", keywords: "watchtower trust risk", onSelect: () => ui.go({ view: "watchtower", tab: "trust" }) },
    { label: "History", icon: "history", kbd: K.kbdAt("view", 3, keys), onSelect: () => ui.go({ view: "history" }) },
    ...(store.get().media.supported ? [{ label: "Vault", icon: "images", keywords: "photos videos audio media files gallery pictures", onSelect: () => ui.go({ view: "media" }) }] : []),
    { label: "Trash", icon: "trash-2", onSelect: () => ui.go({ view: "vault", filter: "trash" }) },
    ...TYPES.map((t) => ({ label: t.plural, icon: t.icon, keywords: "type " + t.label, onSelect: () => ui.go({ view: "vault", filter: "type:" + t.id }) }))
  ];
  const actions = [
    { label: "New item", icon: "plus", kbd: K.kbd("new-item", keys), onSelect: () => ui.open("new") },
    ...TYPES.slice(0, 25).map((t) => ({ label: "New " + t.label.toLowerCase(), icon: t.icon, keywords: "add create " + t.plural, onSelect: () => ui.open("new", { type: t.id }) })),
    { label: "Generate password", icon: "dices", kbd: K.kbd("generator", keys), onSelect: () => ui.open("generator") },
    { label: "New space", icon: "folder-plus", kbd: K.kbd("space-new", keys), onSelect: () => ui.open("space-new") },
    { label: "Import items", icon: "download", onSelect: () => ui.open("import") },
    { label: "Export items", icon: "file-down", onSelect: () => ui.open("export") },
    { label: "Undo last change", icon: "undo-2", kbd: K.kbd("undo", keys), onSelect: undoLast },
    { label: "Rescan with Watchtower", icon: "refresh-cw", keywords: "watchtower health check scan security", onSelect: () => { ui.go({ view: "watchtower" }); wt.rescan(); } },
    { label: "Check passwords against breaches", icon: "shield-alert", keywords: "breach pwned hibp leaked watchtower", onSelect: () => ui.go({ view: "watchtower", tab: "setup" }) },
    { label: "Switch theme", icon: "palette", onSelect: onTheme },
    { label: "Keyboard shortcuts", icon: "keyboard", kbd: K.kbd("shortcuts", keys), onSelect: () => ui.open("shortcuts") },
    { label: "Lock vault", icon: "lock", kbd: K.kbd("lock", keys), onSelect: () => act.lock("manual") }
  ];
  const settings = [["general", "General"], ["security", "Security"], ["recovery", "Recovery"], ["sessions", "Sessions"], ["appearance", "Appearance"], ["spaces", "Spaces"], ["passkeys", "Browser extension"], ["ai", "MCP"], ["import", "Import and export"], ["developer", "Developer"], ["maintenance", "Maintenance"], ["alerts", "Alerts"], ["about", "About"]].filter(([id]) => !U.mobile || !["passkeys", "ai", "developer"].includes(id)).concat(U.mobile ? [["autofill", "Autofill"]] : []).map(([id, label]) => ({ label: "Settings: " + label, icon: "settings", onSelect: () => ui.go({ view: "settings", section: id }) }));
  return <A.CommandMenu open onClose={() => ui.cmd(false)} placeholder="Search items, actions and settings" groups={[{ label: "Items", items, limit: 8, idleLimit: 5 }, { label: "Actions", items: actions, limit: 6, idleLimit: 5 }, { label: "Copy", items: copies, limit: 5, idleLimit: 0 }, { label: "Go to", items: nav, limit: 6, idleLimit: 4 }, { label: "Settings", items: settings, limit: 5, idleLimit: 0 }]} />;
}

export async function undoLast() {
  const r = await act.undo(1);
  ui.toast(r.ok ? { title: "Undone", description: "Vault restored to the previous version.", icon: "undo-2" } : { title: r.error, tone: "danger" });
}

export function ToastHost() {
  const u = useUi();
  const disk = useStore((s) => s.disk);
  const prefs = useStore((s) => s.prefs);
  const t = u.toast;
  const head = disk && disk.commits[0];
  const receipt = t && !t.action && !t.countdown && t.tone !== "neutral" && prefs.receipts !== false && head && t.tone !== "danger" && Math.abs(Math.floor(t.key) - head.ts) < 6000 ? head.id.slice(-7) : null;
  const action = !t ? null : t.action ? <A.Button size="sm" variant="ghost" onClick={() => { t.action.onClick(); ui.clearToast(t.key); }}>{t.action.label}</A.Button> : receipt ? <button type="button" className="receipt" title="Open this commit in History" onClick={() => { ui.go({ view: "history" }); ui.clearToast(t.key); }}><A.Icon name="git-commit-horizontal" size={13} />{receipt}</button> : null;
  // toast-slot: the phone layout in shell.css lifts the host over the tab bar.
  return <A.ToastHost className="toast-slot" toast={t && Object.assign({}, t, { action })} onClear={(key) => ui.clearToast(key)} />;
}

const QL_MOTION = typeof matchMedia === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;

function qlFrom(panel, id) {
  const row = id && document.querySelector('[data-row="' + id + '"]');
  if (!row || !QL_MOTION) return null;
  const a = row.getBoundingClientRect();
  const b = panel.getBoundingClientRect();
  if (!a.width || !b.width) return null;
  const s = Math.max(0.18, Math.min(0.6, a.height * 2.4 / b.height));
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  return "translate(" + dx + "px," + dy + "px) scale(" + s + ")";
}

function QuickLook({ disk }) {
  const u = useUi();
  const [shown, setShown] = React.useState(null);
  const [closing, setClosing] = React.useState(false);
  const panel = React.useRef(null);
  const scrim = React.useRef(null);
  const origin = React.useRef(null);

  React.useEffect(() => {
    if (u.quick) {
      if (!shown || closing) origin.current = u.quick;
      if (closing) [panel.current, scrim.current].forEach((el) => el && el.getAnimations().forEach((x) => x.cancel()));
      setShown(u.quick); setClosing(false); return;
    }
    if (!shown || closing) return;
    setClosing(true);
    const p = panel.current;
    if (p) delete p.dataset.opened;
    const from = p && qlFrom(p, shown);
    const run = [];
    if (p) run.push(p.animate(from ? [{ transform: "none", opacity: 1 }, { transform: from, opacity: 0 }] : [{ transform: "none", opacity: 1 }, { transform: "scale(.96)", opacity: 0 }], { duration: from ? 240 : 140, easing: "cubic-bezier(.4,0,.7,.2)", fill: "forwards" }).finished);
    if (scrim.current) run.push(scrim.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" }).finished);
    Promise.all(run).catch(() => {}).then(() => { if (!ui.get().quick) { setShown(null); setClosing(false); } });
  }, [u.quick]);

  React.useLayoutEffect(() => {
    const p = panel.current;
    if (!p || !shown || closing || shown !== origin.current || p.dataset.opened === shown) return;
    p.dataset.opened = shown;
    const from = qlFrom(p, shown);
    p.animate(from ? [{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }] : [{ transform: "scale(.96)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: from ? 420 : 180, easing: from ? "cubic-bezier(.18,1.02,.3,1.03)" : (getComputedStyle(document.documentElement).getPropertyValue("--ease-soft").trim() || "ease-out") });
    scrim.current && scrim.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }, [shown, closing]);

  React.useEffect(() => {
    if (!shown) return;
    const k = (e) => { if (e.key === "Escape" && ui.get().quick) { e.stopPropagation(); e.preventDefault(); ui.quick(null); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [shown]);

  const it = shown && disk.items.find((i) => i.id === shown);
  if (!it) return null;
  const t = getType(it.type);
  const tot = linkedTotp(disk, it) || (it.type === "totp" ? it : null);
  return (
    <A.QuickLook ref={panel} scrimRef={scrim} closing={closing} icon={t.icon} title={titleOf(it)} subtitle={t.label + (it.space ? " · " + it.space : "")} onClose={() => ui.quick(null)}
      footer={<><span>Space or Esc to close</span><A.Button size="sm" variant="ghost" onClick={() => { const id = it.id; ui.quick(null); ui.select(id); }}>Open item</A.Button></>}>
      {it.f.file && /^image/.test(it.f.file.mime || "") && <QuickImage id={it.id} mime={it.f.file.mime} />}
      {it.type === "note" && <pre className="quick-note">{String(it.f.content || "").split("\n").slice(0, 18).join("\n")}</pre>}
      {tot && <div className="quick-totp"><A.TotpCode secret={tot.f.secret.replace(/\s/g, "")} size="lg" /></div>}
      <A.KeyValueList>{t.fields.filter((x) => x.key !== t.titleKey && it.f[x.key] && !["file", "note", "custom", "totp"].includes(x.kind)).slice(0, 6).map((x) => <A.KeyValue key={x.key} label={x.label} mono={!!x.mono}>{isSecretKind(x.kind) ? "••••••••••" : Array.isArray(it.f[x.key]) ? it.f[x.key].join(", ") : String(it.f[x.key])}</A.KeyValue>)}</A.KeyValueList>
    </A.QuickLook>
  );
}

function QuickImage({ id, mime }) {
  const [src, setSrc] = React.useState(null);
  React.useEffect(() => { let live = true; act.itemFile(id).then((r) => { if (live && r && r.data) setSrc("data:" + (r.mime || mime) + ";base64," + r.data); }); return () => { live = false; }; }, [id]);
  return src ? <img className="filepreview-img" src={src} alt="" /> : null;
}

function runMenu(action, disk, session) {
  const u = ui.get();
  const sel = u.route.view === "vault" && u.selected && disk.items.find((i) => i.id === u.selected);
  if (action === "new-item") { if (!session.readonly) ui.open("new"); return; }
  if (action === "lock") { act.lock("manual"); return; }
  if (action === "settings") { ui.go({ view: "settings" }); return; }
  if (action === "search") { ui.cmd(true); return; }
  if (action === "generator") { ui.open("generator"); return; }
  if (action === "space-new") { ui.open("space-new"); return; }
  if (action === "import") { if (!session.readonly) ui.open("import"); return; }
  if (action === "export") { ui.open("export"); return; }
  if (action === "shortcuts") { ui.open("shortcuts"); return; }
  if (action === "find") { ui.go({ view: "vault" }); setTimeout(() => { const el = document.querySelector(".list .apm-listhead-search input"); el && el.focus(); }, 30); return; }
  if (action === "toggle-sidebar") { store.savePrefs({ sidebar: !store.get().prefs.sidebar }); return; }
  if (action === "undo") { undoLast(); return; }
  if (action.startsWith("view-")) { ui.go({ view: action.slice(5), filter: "all" }); return; }
  if (!sel) { ui.toast({ title: "Select an item first", tone: "neutral" }); return; }
  const t = getType(sel.type);
  if (action === "copy-password") { const v = primaryValue(sel); if (v) { copied((t.fields.find((x) => x.key === t.primary) || {}).label || "secret", v, true, disk.settings.clipboard); act.used(sel.id); } else ui.toast({ title: "Nothing to copy", tone: "neutral" }); return; }
  if (action === "copy-username") { if (sel.f.username) copied("username", sel.f.username, false); else ui.toast({ title: "No username on this item", tone: "neutral" }); }
}

export function Shell({ theme, onTheme }) {
  const disk = useStore((s) => s.disk);
  const prefs = useStore((s) => s.prefs);
  const session = useStore((s) => s.session);
  const u = useUi();
  const space = prefs.space ?? "all";
  // pm runs Watchtower. Rescan when the vault or the space changes, and
  // refresh Activity every minute for events from pm and the extension.
  React.useEffect(() => { wt.scan(space); }, [disk && disk.meta.modified, disk && disk.items.length, disk && disk.meta.alerts, disk && disk.meta.profile, disk && disk.meta.breachCheck, space]);
  React.useEffect(() => { const t = setInterval(() => wt.activity(), 60000); return () => { clearInterval(t); wt.reset(); }; }, []);

  React.useEffect(() => {
    const onKey = (e) => {
      act.activity();
      if (!K.eventCombo(e)) return;
      const keys = prefs.keys;
      const is = (id) => K.matches(e, id, keys);
      if (is("search")) { e.preventDefault(); ui.cmd(!u.cmd); return; }
      if (u.dialog) return;
      if (is("lock")) { e.preventDefault(); act.lock("manual"); return; }
      if (is("space-new")) { e.preventDefault(); ui.open("space-new"); return; }
      if (is("new-item")) { e.preventDefault(); if (!session.readonly) ui.open("new"); return; }
      if (is("settings")) { e.preventDefault(); ui.go({ view: "settings" }); return; }
      if (is("shortcuts")) { e.preventDefault(); ui.open("shortcuts"); return; }
      if (is("generator")) { e.preventDefault(); ui.open("generator"); return; }
      if (is("toggle-sidebar")) { e.preventDefault(); store.savePrefs({ sidebar: !prefs.sidebar }); return; }
      if (is("undo") && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); if (!session.readonly) undoLast(); return; }
      const view = K.rangeIndex(e, "view", keys);
      if (view >= 0) { e.preventDefault(); ui.go({ view: K.command("view").values[view], filter: "all" }); return; }
      const sel = u.route.view === "vault" && u.selected && disk.items.find((i) => i.id === u.selected);
      if (sel) {
        const t = getType(sel.type);
        if (is("copy-password")) { e.preventDefault(); const v = primaryValue(sel); if (v) { copied((t.fields.find((x) => x.key === t.primary) || {}).label || "secret", v, true, disk.settings.clipboard); act.used(sel.id); } else ui.toast({ title: "Nothing to copy", tone: "neutral" }); return; }
        if (is("copy-username")) { e.preventDefault(); if (sel.f.username) copied("username", sel.f.username, false); else ui.toast({ title: "No username on this item", tone: "neutral" }); return; }
        if (is("copy-otp")) { e.preventDefault(); const tt = linkedTotp(disk, sel) || (sel.type === "totp" ? sel : null); if (tt) A.totp(tt.f.secret.replace(/\s/g, "")).then((c) => copied("one-time code", c, true, disk.settings.clipboard)); else ui.toast({ title: "No one-time code for this item", tone: "neutral" }); return; }
        if (is("open-website")) { e.preventDefault(); const url = sel.f.website || (sel.f.urls || [])[0] || sel.f.registry_url; if (url) openUrl(url); else ui.toast({ title: "No website on this item", tone: "neutral" }); return; }
      }
      const filter = K.rangeIndex(e, "filter", keys);
      if (filter >= 0) { e.preventDefault(); ui.go({ view: "vault", filter: K.command("filter").values[filter] }); return; }
    };
    const onMove = () => act.activity();
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousemove", onMove); };
  });

  React.useEffect(() => {
    const t = setInterval(() => {
      const s = store.get().session;
      const st = store.get().disk ? store.get().disk.settings : disk.settings;
      const idleMin = st.inactivity == null || st.inactivity === "" ? 15 : Number(st.inactivity);
      const maxMin = st.sessionTimeout == null || st.sessionTimeout === "" ? 60 : Number(st.sessionTimeout);
      // Inside the native iPhone app, which sees every touch, the app runs auto-lock.
      if (s.unlocked && !embedded) {
        if (idleMin > 0 && Date.now() - s.lastActive > idleMin * 60000) act.lock("idle");
        else if (maxMin > 0 && Date.now() - s.unlockedAt > maxMin * 60000) act.lock("expired");
      }
      if (s.readonly && s.readonlyUntil && Date.now() > s.readonlyUntil) act.endReadonly();
    }, 5000);
    const ev = (e) => { const d = e.detail || {}; if (d.name) ui.open(d.name, d.props); };
    const offMenu = window.apm ? window.apm.on("menu", (d) => { const S = store.get(); if (S.disk && S.session.unlocked && d && d.action) runMenu(d.action, S.disk, S.session); }) : null;
    const go = (e) => ui.go(e.detail || {});
    window.addEventListener("apm:open", ev); window.addEventListener("apm:go", go);
    return () => { clearInterval(t); if (offMenu) offMenu(); window.removeEventListener("apm:open", ev); window.removeEventListener("apm:go", go); };
  }, []);

  const phone = usePhone();
  React.useEffect(() => { window.__apmBack = goBack; return () => { if (window.__apmBack === goBack) delete window.__apmBack; }; }, []);
  React.useEffect(() => {
    if (!phone) return;
    const touch = () => act.activity();
    window.addEventListener("touchstart", touch, { passive: true });
    return () => window.removeEventListener("touchstart", touch);
  }, [phone]);

  const view = u.route.view;
  if (phone) {
    // Detail screens are pushed over the tabs, the way Android apps do it.
    const pushed = (view === "vault" && (u.selected || u.editing)) || (view === "settings" && u.route.section);
    return (
      <div className={cx("shell", "is-phone", pushed && "is-pushed")}>
        <div className={cx("drawer", u.drawer && "is-open")} aria-hidden={!u.drawer}>
          <div className="drawer-scrim" onClick={() => ui.drawer(false)} />
          <Sidebar theme={theme} onTheme={onTheme} phone />
        </div>
        <div className="main" key={view}>
          {view === "vault" && <Vault />}
          {view === "authenticator" && <Authenticator />}
          {view === "watchtower" && <Watchtower />}
          {view === "history" && <History />}
          {view === "media" && <Media />}
          {view === "settings" && <Settings theme={theme} onTheme={onTheme} />}
        </div>
        {!nativeIos && !pushed && <TabBar view={view} />}
        <CommandHost disk={disk} onTheme={onTheme} />
        <QuickLook disk={disk} />
        <DialogHost />
        <ToastHost />
      </div>
    );
  }
  return (
    <div className={cx("shell", !prefs.sidebar && "no-side")}>
      {prefs.sidebar && <Sidebar theme={theme} onTheme={onTheme} />}
      <div className="main" key={view}>
        {view === "vault" && <Vault />}
        {view === "authenticator" && <Authenticator />}
        {view === "watchtower" && <Watchtower />}
        {view === "history" && <History />}
        {view === "media" && <Media />}
        {view === "settings" && <Settings theme={theme} onTheme={onTheme} />}
      </div>
      {/* After .main: Electron applies app-region in DOM order, so this no-drag must come after the list header's drag. */}
      {!prefs.sidebar && <div className="side-collapsed drag"><div className="nodrag"><A.IconButton icon="panel-left" label="Show sidebar" kbd={K.kbd("toggle-sidebar", prefs.keys)} onClick={() => store.savePrefs({ sidebar: true })} /></div>{disk.newerFormat && <div className="nodrag side-collapsed-ro"><A.IconButton icon="eye" label={"Read-only. " + NEWER_VAULT} onClick={() => store.savePrefs({ sidebar: true })} /></div>}</div>}
      <CommandHost disk={disk} onTheme={onTheme} />
      <QuickLook disk={disk} />
      <DialogHost />
      <ToastHost />
    </div>
  );
}
