import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act, store } from "../lib/store.js";
import { ui, openUrl } from "../lib/ui.js";
import { SPACE_COLORS, SpaceDot } from "../screens/spaces.jsx";
import { Card, Head } from "./common.jsx";
import { NoticeHint } from "./security.jsx";
import LINKS from "../../../electron/links.json";

const cx = U.cx;
const bare = (url) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

export function General() {
  const disk = useStore((s) => s.disk);
  const prefs = useStore((s) => s.prefs);
  const info = useStore((s) => s.info) || {};
  const status = useStore((s) => s.status) || {};
  const m = disk.meta;
  const st = disk.settings;
  const [name, setName] = React.useState(m.name);
  React.useEffect(() => { setName(m.name); }, [m.name]);
  const path = status.path || m.path;
  return (
    <>
      <Head title="General" description={U.os("The vault file on this Mac and how the app behaves.")} cli="pm info" />
      <Card title="Vault" description="Shown in the window title and on the lock screen."

        footer={<A.Button size="sm" variant="primary" disabled={!name.trim() || name === m.name || disk.readonly} onClick={async () => { const r = await act.meta({ name: name.trim() }); if (r.ok) ui.toast({ title: "Vault renamed" }); }}>Save</A.Button>}>
        <A.Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} />
      </Card>
      <Card title="Vault file" flush cli="pm loaded">
        <A.SettingRow title="Location" description={<span className="mono-inline path-wrap">{U.mobile ? "Inside the APM app · " + String(path || "").split("/").pop() : String(path || "").replace(/^\/Users\/[^/]+/, "~")}</span>}>{!U.mobile && <A.Button size="sm" icon="folder-open" onClick={() => window.apm.shell.showItemInFolder(path)}>Show in Finder</A.Button>}</A.SettingRow>
        <A.SettingRow title="Size" description={U.n(disk.items.length, "item") + ", " + U.n(disk.spaces.length, "space") + ", " + disk.trash.length + " in Trash"}><span className="mono">{status.size ? U.bytes(status.size) : "unknown"}</span></A.SettingRow>
        <A.SettingRow title="Last changed" description={m.created ? "Created " + U.date(m.created) : "Created before APM tracked it"}><span>{m.modified || status.modified ? U.agoLong(m.modified || status.modified) : "unknown"}</span></A.SettingRow>
        <A.SettingRow title="Format" description="The same file pm reads and writes"><A.Badge outline>APMVAULT v4</A.Badge></A.SettingRow>
      </Card>
      <Card title="Behavior" flush>
        <A.SettingRow title="Open to" description="What you see after unlocking." htmlFor="open-to"><A.Select id="open-to" size="sm" value={st.openOnLaunch} onChange={(v) => act.settings({ openOnLaunch: v })} options={[{ value: "all", label: "All items" }, { value: "fav", label: "Favorites" }, { value: "last", label: "Last viewed" }, { value: "authenticator", label: "Authenticator" }]} /></A.SettingRow>
        <A.SettingRow title="Copy on click" description="Clicking a secret field copies it instead of selecting the text."><A.Switch label="Copy on click" checked={!!st.copyOnClick} onChange={(v) => act.settings({ copyOnClick: v })} /></A.SettingRow>
        <A.SettingRow title="Confirm before deleting" description="Items go to Trash either way, and stay there until you empty it."><A.Switch label="Confirm before deleting" checked={!!st.confirmDelete} onChange={(v) => act.settings({ confirmDelete: v })} /></A.SettingRow>
        <A.SettingRow title="Sounds" description="A soft chime when the vault unlocks and locks."><A.Switch label="Sounds" checked={!!prefs.sounds} onChange={(v) => store.savePrefs({ sounds: v })} /></A.SettingRow>
      </Card>
      <Card title="Updates" cli="pm update"
        footer={<A.Button size="sm" icon="external-link" onClick={() => openUrl(LINKS.releases)}>See releases</A.Button>}>
        <div className="version-row">
          <A.Mark size={36} tile />
          <div className="stack-2"><b>APM {info.version || ""}</b><span className="muted small">{[info.platform === "darwin" ? "macOS" : info.platform === "android" ? "Android " + (info.android || "") : info.platform === "ios" ? "iOS " + (info.ios || "") : info.platform, info.arch === "arm64" ? "Apple silicon" : info.arch].filter(Boolean).join(" · ")}</span></div>
        </div>
      </Card>
    </>
  );
}

export function SpacesSettings() {
  const disk = useStore((s) => s.disk);
  const count = (n) => disk.items.filter((i) => (i.space || "") === n).length;
  const rows = [{ id: "", name: "Default", color: 7, fixed: true }].concat(disk.spaces);
  return (
    <>
      <Head title="Spaces" cli="pm space list" description="Separate groups of items inside one vault, like Work and Family. Every space shares the same master password." actions={<A.Button size="sm" variant="primary" icon="folder-plus" kbd={["⇧", "⌘", "N"]} onClick={() => ui.open("space-new")}>New space</A.Button>} />
      <Card flush>
        {rows.map((s) => (
          <div key={s.id || "default"} className="space-row">
            <ColorPick value={s.color} disabled={s.fixed || disk.readonly} onChange={(c) => act.spaceColor(s.id, c)} />
            <div className="space-row-text"><b>{s.name}</b><span>{U.n(count(s.fixed ? "" : s.name), "item")}{s.fixed ? " · cannot be removed" : s.created ? " · created " + U.date(s.created) : ""}</span></div>
            <A.Button size="sm" variant="ghost" onClick={() => { store.savePrefs({ space: s.fixed ? "" : s.name }); ui.go({ view: "vault", filter: "all" }); }}>Open</A.Button>
            {!s.fixed && <A.Menu align="end" width={200} trigger={<A.IconButton icon="ellipsis" label={"More for " + s.name} tip={false} />} items={[
              { label: "Rename", icon: "pencil", onSelect: () => ui.open("space-rename", { id: s.id }) },
              { separator: true },
              { label: "Delete space", icon: "trash-2", danger: true, onSelect: () => ui.open("space-delete", { id: s.id }) }
            ]} />}
          </div>
        ))}
      </Card>
    </>
  );
}

function ColorPick({ value, onChange, disabled }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);
  React.useEffect(() => { if (!open) return; const d = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }; document.addEventListener("mousedown", d); return () => document.removeEventListener("mousedown", d); }, [open]);
  return (
    <span className="cpick" ref={ref}>
      <button type="button" className="cpick-btn" disabled={disabled} aria-label="Space color" onClick={() => setOpen(!open)}><SpaceDot color={value} size={10} /></button>
      {open && <div className="cpick-pop">{SPACE_COLORS.slice(0, 7).map((c, i) => <button key={c} type="button" className={cx("cpick-sw", value === i && "is-on")} style={{ background: c }} aria-label={"Color " + (i + 1)} onClick={() => { onChange(i); setOpen(false); }} />)}</div>}
    </span>
  );
}

// Alerts the level controls. They go to the alert email while alerts are on.
const ALERT_EVENTS = [
  { level: 1, actions: ["UNLOCK_FAILED"], label: "Failed unlock attempts" },
  { level: 1, actions: ["ANOMALY"], label: "Unusual activity" },
  { level: 1, actions: ["RECOVERY_REQUIRED"], label: "Vault locked after wrong passwords" },
  { level: 3, actions: ["ENTRY_ADDED", "ENTRY_MODIFIED", "ENTRY_DELETED"], label: "Items added, changed or deleted" }
];

// Sensitive actions pm always emails about, whatever the level.
const ALWAYS_EVENTS = [
  { actions: ["MASTER_PASSWORD_CHANGED"], label: "Master password changed" },
  { actions: ["RECOVERY_COMPLETED", "RECOVERY_QUORUM_SUCCESS"], label: "Vault recovered" },
  { actions: ["RECOVERY_EMAIL_SET", "RECOVERY_KEY_CREATED", "RECOVERY_CODES_GENERATED", "RECOVERY_PASSKEY_REGISTERED", "RECOVERY_PASSKEY_DISABLED", "RECOVERY_QUORUM_CONFIGURED"], label: "Recovery set up, replaced or removed" },
  { actions: ["RECOVERY_RESET"], label: "All recovery data removed" },
  { actions: ["PROFILE_CHANGED", "PROFILE_EDITED"], label: "Encryption profile changed" },
  { actions: ["SETTINGS_CHANGED"], label: "Alert and lockout settings changed" },
  { actions: ["DATA_EXPORTED"], label: "Vault exported" },
  { actions: ["VAULT_DESTROYED"], label: "Vault destroyed" },
  { actions: ["TOUCHID_ENABLED", "TOUCHID_REMOVED"], label: U.os("Touch ID turned on or off") },
  { actions: ["MCP_ASSISTANT_ALLOWED", "MCP_ASSISTANT_REVOKED", "MCP_ASSISTANT_PERMS_CHANGED", "MCP_ASSISTANT_BYPASS", "MCP_TOKEN_CREATED", "MCP_TOKEN_REVOKED"], label: "AI assistant allowed, revoked or given more access" },
  { actions: ["BRIDGE_PAIRED", "EXTENSION_LINKED"], label: "Browser extension paired" },
  { actions: ["EPHEMERAL_SESSION_ISSUED", "EPHEMERAL_SESSION_REVOKED"], label: "Session created or revoked" }
];

export function Alerts() {
  const disk = useStore((s) => s.disk);
  const m = disk.meta;
  const [email, setEmail] = React.useState(m.alertEmail || "");
  const lvl = m.securityLevel || 1;
  const leveled = (e) => m.alerts && ALERT_EVENTS.some((x) => x.actions.includes(e.action) && x.level <= lvl);
  const always = (e) => ALWAYS_EVENTS.some((x) => x.actions.includes(e.action));
  const recent = disk.audit.filter((e) => leveled(e) || always(e)).slice(0, 8);
  return (
    <>
      <Head title="Alerts" cli="pm auth alerts" description="Get an email when something important happens to this vault. The APM server sends the emails. Nothing is sent until you add an alert or recovery email, or sign in to an APM account." />
      <Card flush>
        <A.SettingRow icon="bell" title="Security alerts" description={m.alerts ? "On. Watchtower counts this toward your vault health." : "Off. Watchtower suggests turning this on."}><A.Switch label="Security alerts" checked={!!m.alerts} onChange={(v) => { if (v && !m.alertEmail && !email) { ui.toast({ title: "Add an email below first", tone: "neutral", icon: "mail" }); return; } act.meta(v && !m.alertEmail ? { alerts: true, alertEmail: email } : { alerts: v }); }} /></A.SettingRow>
        <A.SettingRow icon="radar" title="Unusual activity" description={<>Failed unlocks, new devices, unlocks at unusual hours, many secrets shown at once, spikes in AI agent access and signs of tampering are always recorded in Activity. With this on, serious ones also raise a security alert when alerts are on. <A.Button variant="link" onClick={() => ui.go({ view: "watchtower", tab: "activity" })}>Open Activity</A.Button></>}><A.Switch label="Unusual activity" checked={!!m.anomaly} onChange={(v) => act.meta({ anomaly: v })} /></A.SettingRow>
      </Card>
      <Card title="Where alerts go" description="Only the last four characters of this address are stored in logs."
        footer={<A.Button size="sm" variant="primary" disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email === m.alertEmail} onClick={async () => { const r = await act.meta({ alertEmail: email }); if (r.ok) ui.toast({ title: "Alerts will go to " + email }); }}>Save</A.Button>}>
        <A.Input label="Email" type="email" icon="mail" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Card>
      <Card title="What to send" cli={"pm auth level " + lvl}>
        <div className="levels">
          {[[1, "Critical only", "Failed unlocks, lockouts and serious unusual activity."], [2, "Security changes", "The same as level 1. Security changes are always emailed."], [3, "Everything", "Level 1, plus every item added, changed or deleted. Noisy."]].map(([v, t, d]) => (
            <button key={v} type="button" className={cx("level", lvl === v && "is-on")} disabled={!m.alerts} onClick={() => act.meta({ securityLevel: v })} aria-pressed={lvl === v ? "true" : "false"}>
              <span className="level-top"><span className="level-n">Level {v}</span>{lvl === v && <A.Icon name="check" size={14} strokeWidth={2.5} />}</span>
              <b>{t}</b><span>{d}</span>
            </button>
          ))}
        </div>
        <div className="alert-events">{ALERT_EVENTS.map((x) => <span key={x.label} className={cx("alert-ev", x.level <= lvl && m.alerts && "is-on")}><A.Icon name={x.level <= lvl && m.alerts ? "check" : "minus"} size={12} strokeWidth={2.25} />{x.label}</span>)}</div>
      </Card>
      <Card title="Always emailed" description={m.noticeEmail ? "At every level, to " + m.noticeEmail + ". That is your APM account email when you are signed in, otherwise the alert email while alerts are on, otherwise your recovery email." : null}>
        {!m.noticeEmail && <NoticeHint m={m} />}
        <div className="alert-events">{ALWAYS_EVENTS.map((x) => <span key={x.label} className={cx("alert-ev", m.noticeEmail && "is-on")}><A.Icon name={m.noticeEmail ? "check" : "minus"} size={12} strokeWidth={2.25} />{x.label}</span>)}</div>
      </Card>
      <Card title="Recent alertable events" flush>
        {recent.length === 0 ? <div className="apm-card-empty">Nothing at this level yet.</div> : recent.map((e) => (
          <div key={e.id} className="mini-event">
            <span className={cx("mini-event-dot", /FAILED|ANOMALY|DESTROYED/.test(e.action) && "is-danger")} />
            <span className="mono-small">{e.action}</span>
            <span className="muted grow ellipsis">{e.details}</span>
            <span className="muted small">{U.ago(e.ts)}</span>
            <span className="small">{(always(e) ? m.noticeEmail : leveled(e)) ? "Emailed" : "Logged"}</span>
          </div>
        ))}
      </Card>
    </>
  );
}

export function About() {
  const info = useStore((s) => s.info) || {};
  return (
    <>
      <div className="about-hero">
        <A.Mark size={64} tile />
        <div className="stack-4"><h1 className="title-1 about-title">APM</h1><span className="muted">A local-first password and secrets manager for people who live in the terminal.</span></div>
      </div>
      <Card flush>
        <A.SettingRow title="Version"><span className="mono">{info.version || "unknown"}</span></A.SettingRow>
        <A.SettingRow title="Vault format" description="APMVAULT header, v4 payload"><span className="mono">v4</span></A.SettingRow>
        <A.SettingRow title="License"><span>MIT</span></A.SettingRow>
        <A.SettingRow title="Source"><A.Button size="sm" variant="ghost" iconRight="arrow-up-right" onClick={() => openUrl(LINKS.repo)}>{bare(LINKS.repo)}</A.Button></A.SettingRow>
        <A.SettingRow title="Documentation"><A.Button size="sm" variant="ghost" iconRight="arrow-up-right" onClick={() => openUrl(LINKS.docs)}>{bare(LINKS.docs)}</A.Button></A.SettingRow>
        <A.SettingRow title="Keyboard shortcuts"><A.Button size="sm" icon="keyboard" kbd={["⌘", "/"]} onClick={() => ui.open("shortcuts")}>Show</A.Button></A.SettingRow>
      </Card>
    </>
  );
}
