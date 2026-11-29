import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore } from "../lib/store.js";
import { ui, useUi, usePhone } from "../lib/ui.js";
import { General, Alerts, About, SpacesSettings } from "./general.jsx";
import { Security } from "./security.jsx";
import { RecoverySettings } from "./recovery.jsx";
import { Sessions } from "./sessions.jsx";
import { Appearance } from "./appearance.jsx";
import { Passkeys } from "./passkeys.jsx";
import { AiAccess } from "./ai.jsx";
import { ImportExport, Developer, Maintenance } from "./data.jsx";
import { Autofill } from "./autofill.jsx";
import { AccountSync } from "./account.jsx";

const cx = U.cx;

const DESKTOP_ONLY = ["passkeys", "ai", "developer"];

const BASE_SECTIONS = [
  { group: "Vault", items: [
    { id: "general", label: "General", icon: "settings", keys: "name path version update behavior copy confirm density" },
    { id: "security", label: "Security", icon: "shield", keys: "master password touch id clipboard profile argon2 cipher encryption policy wrong attempts lockout require recovery" },
    { id: "recovery", label: "Recovery", icon: "life-buoy", keys: "email recovery key codes passkey quorum trustee shares forgot" },
    { id: "sessions", label: "Sessions", icon: "clock", keys: "auto lock autolock auto-lock inactivity idle sleep never timeout maximum unlock read-only ephemeral agent ci session revoke terminal" }
  ] },
  { group: "App", items: [
    { id: "appearance", label: "Appearance", icon: "palette", keys: "theme dark light custom colors nord dracula density website icons logos favicon cache" },
    { id: "spaces", label: "Spaces", icon: "layers", keys: "space work family rename delete color" },
    { id: "alerts", label: "Alerts", icon: "bell", keys: "security alerts email anomaly unusual activity level" }
  ] },
  { group: "Connections", items: [
    { id: "account", label: "Account and sync", icon: "cloud", keys: "apm sync account sign in sign up create login devices link qr code approve deny revoke email verify end-to-end encrypted master password delete account sign out" },
    { id: "passkeys", label: "Browser extension", icon: "puzzle", keys: "passkey browser extension bridge pairing pair connect token webauthn autofill fill chrome edge arc brave" },
    { id: "ai", label: "MCP", icon: "mcp", keys: "ai access model context protocol claude cursor codex vscode windsurf gemini assistants agents connect allow permissions tokens approvals requests transactions pause resume bypass always allow touch id approve expire expiry new assistants block secrets 2fa default permissions" }
  ] },
  { group: "Data", items: [
    { id: "import", label: "Import and export", icon: "arrow-up-down", keys: "import export csv json bitwarden 1password backup" },
    { id: "developer", label: "Developer", icon: "terminal", keys: "inject env apminject shell cli zsh completions command line pm install uninstall terminal engine path usr local bin" },
    { id: "maintenance", label: "Maintenance", icon: "eraser", keys: "cleanup prune storage destroy reset danger" }
  ] },
  { group: null, items: [{ id: "about", label: "About", icon: "info", keys: "version license shortcuts source documentation" }] }
];
// Phones have no browser extension bridge, MCP or pm command, and add the
// phone's autofill service.
export const SECTIONS = U.mobile
  ? [{ group: U.ios ? "This iPhone" : "This phone", items: [{ id: "autofill", label: "Autofill", icon: "key-round", keys: U.ios ? "autofill fill passwords keychain safari ios save login password one-time code" : "autofill fill default service chrome android save login password one-time code" }] }]
    .concat(BASE_SECTIONS.map((g) => ({ ...g, items: g.items.filter((x) => !DESKTOP_ONLY.includes(x.id)) })).filter((g) => g.items.length))
  : BASE_SECTIONS;
const ALL = SECTIONS.flatMap((g) => g.items);

export function Settings({ theme, onTheme }) {
  const u = useUi();
  const disk = useStore((s) => s.disk);
  const [q, setQ] = React.useState("");
  const phone = usePhone();
  const picked = ALL.find((x) => x.id === u.route.section) ? u.route.section : null;
  const cur = picked || "general";
  const scroller = React.useRef(null);
  React.useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; try { history.replaceState(null, "", "#settings-" + cur); } catch (e) {} }, [cur]);
  const match = (x) => !q || (x.label + " " + x.keys).toLowerCase().includes(q.toLowerCase());
  const pendingAi = disk.mcp.tx.filter((t) => t.status === "pending").length;
  const acc = useStore((s) => s.account);
  const syncAsk = acc.status && acc.status.signedIn ? acc.prompts.length + (acc.keysChanged ? 1 : 0) : 0;
  const badge = { ai: pendingAi ? String(pendingAi) : null, account: syncAsk ? String(syncAsk) : null };
  const body = {
    general: <General />, security: <Security />, recovery: <RecoverySettings />, sessions: <Sessions />,
    appearance: <Appearance theme={theme} onTheme={onTheme} />, spaces: <SpacesSettings />, alerts: <Alerts />,
    passkeys: <Passkeys />, ai: <AiAccess />,
    import: <ImportExport />, developer: <Developer />, maintenance: <Maintenance />, about: <About />,
    autofill: <Autofill />,
    account: <AccountSync />
  }[cur];
  const label = (ALL.find((x) => x.id === cur) || {}).label;
  return (
    <div className={cx("settings", phone && (picked ? "is-section" : "is-list"))}>
      <nav className="settings-nav" aria-label="Settings">
        <div className="settings-nav-top drag"><span className="nodrag settings-nav-title">Settings</span></div>
        <div className="settings-nav-search"><A.SearchField size="sm" placeholder="Find a setting" value={q} onChange={setQ} shortcut={null} /></div>
        <div className="settings-nav-scroll">
          {SECTIONS.map((g, gi) => {
            const items = g.items.filter(match);
            if (!items.length) return null;
            return (
              <div key={gi} className="settings-nav-group">
                {g.group && <div className="settings-nav-label">{g.group}</div>}
                {items.map((x) => <A.NavItem key={x.id} icon={x.icon} label={x.label} active={cur === x.id} badge={badge[x.id] ? { tone: "accent", text: badge[x.id] } : null} onClick={() => { ui.go({ view: "settings", section: x.id }); }} />)}
              </div>
            );
          })}
          {!ALL.some(match) && <div className="settings-nav-empty">No settings match “{q}”</div>}
        </div>
      </nav>
      <div className="settings-body" ref={scroller}>
        <div className="page-bar drag">{phone && <div className="phone-bar"><A.IconButton icon="arrow-left" label="Back" onClick={() => ui.go({ section: null })} /><b>{label}</b></div>}</div>
        <div className="settings-inner" key={cur}>{body}</div>
      </div>
    </div>
  );
}
