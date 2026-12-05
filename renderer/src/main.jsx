import { useStore, store, A as act } from "./lib/store.js";
import { ui } from "./lib/ui.js";
import { A } from "./lib/ds.js";
import U from "./lib/util.js";
import { PRESETS, applyTheme } from "./lib/themes.js";
import { Welcome, Setup, Lock, Recovery, OpenVault } from "./screens/auth.jsx";
import { Shell, ToastHost } from "./screens/shell.jsx";
import { PairHost } from "./screens/pair.jsx";
import { SignInNew, ApprovalHost, KeysHost } from "./screens/sync.jsx";
import { nativeIos, nativeSegments, sendPrefs } from "./lib/native-ios.js";
import { menuKeys } from "./lib/keys.js";

if (nativeIos) A.setNativeSegments(nativeSegments);
// macOS draws the traffic lights inside the window (titleBarStyle hiddenInset); shell.css keeps clear of them.
if (window.apm && window.apm.platform === "darwin") document.documentElement.setAttribute("data-titlebar", "inset");

const resolveTheme = (prefs) => {
  const id = prefs.theme || "system";
  if (id === "system") return { id: "system" };
  return PRESETS.find((p) => p.id === id) || (prefs.customThemes || []).find((t) => t.id === id) || { id: "system" };
};

function useSystemDark() {
  const q = React.useMemo(() => window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null, []);
  const [dark, setDark] = React.useState(q ? q.matches : true);
  React.useEffect(() => { if (!q) return; const f = (e) => setDark(e.matches); q.addEventListener ? q.addEventListener("change", f) : q.addListener(f); return () => { q.removeEventListener ? q.removeEventListener("change", f) : q.removeListener(f); }; }, [q]);
  return dark;
}

function Boot() {
  return <A.AuthFrame bare><div aria-busy="true"><A.AuthHead mark markSize={48} pulse /></div></A.AuthFrame>;
}

function Fatal({ message }) {
  return (
    <A.AuthFrame bare wide>
      <A.AuthHead icon="triangle-alert" title="APM could not start" description={message}>
        {window.apm && <A.Button variant="primary" icon="rotate-ccw" onClick={() => window.apm.app.relaunch()}>Restart APM</A.Button>}
      </A.AuthHead>
    </A.AuthFrame>
  );
}

function App() {
  const S = useStore();
  const prefs = S.prefs;
  const sysDark = useSystemDark();
  const theme = resolveTheme(prefs);
  const [base, setBase] = React.useState(() => applyTheme(theme, sysDark));
  const [screen, setScreen] = React.useState(null);
  const key = (theme.id || "") + JSON.stringify(theme.c || {}) + sysDark;
  React.useLayoutEffect(() => { setBase(applyTheme(theme, sysDark)); }, [key]);
  React.useEffect(() => { document.documentElement.setAttribute("data-density", prefs.density || "comfortable"); }, [prefs.density]);
  React.useEffect(() => { if (nativeIos) sendPrefs(prefs); }, [prefs]);
  React.useEffect(() => { act.boot(); const phone = window.apm && (window.apm.android || window.apm.ios); if (phone) phone.ready(); }, []);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (!S.session.unlocked) return;
    if (screen) setScreen(null);
    const hashed = first.current && location.hash.length > 1;
    first.current = false;
    if (hashed) return;
    const o = S.disk && S.disk.settings.openOnLaunch;
    if (o === "fav") ui.go({ view: "vault", filter: "fav" });
    else if (o === "authenticator") ui.go({ view: "authenticator" });
    else if (o === "last" && prefs.view) ui.go({ view: prefs.view });
    else ui.go({ view: "vault", filter: "all" });
  }, [S.session.unlocked]);
  React.useEffect(() => { document.title = S.disk && S.session.unlocked ? S.disk.meta.name + " · APM" : S.status && S.status.exists ? "Locked · APM" : "APM"; }, [S.disk && S.disk.meta.name, S.session.unlocked, S.status && S.status.exists]);
  React.useEffect(() => {
    if (!window.apm || !window.apm.menu) return;
    let last = "";
    const push = () => {
      const u = ui.get();
      // keys: the app menu shows (and on macOS answers to) custom shortcuts.
      const next = { locked: !S.session.unlocked, hasSelection: !!(S.session.unlocked && u.route.view === "vault" && u.selected), keys: menuKeys(store.get().prefs.keys) };
      const key = JSON.stringify(next);
      if (key !== last) { last = key; window.apm.menu.setState(next); }
    };
    push();
    return ui.subscribe(push);
  }, [S.session.unlocked, prefs.keys]);
  const onTheme = () => store.savePrefs({ theme: base === "dark" ? "light" : "dark" });

  if (S.phase === "boot") return <Boot />;
  if (S.phase === "fatal") return <Fatal message={S.fatal} />;
  const exists = !!(S.status && S.status.exists);
  const back = () => setScreen(null);
  const gate = () => {
    if (screen === "setup" && !S.session.unlocked) return <Setup onCancel={() => setScreen(exists ? "welcome" : null)} />;
    if (screen === "open" && !S.session.unlocked) return <OpenVault onCancel={() => setScreen(exists ? "welcome" : null)} />;
    if (screen === "account" && !S.session.unlocked) return <SignInNew existing={exists && !U.mobile ? S.status.path : null} onCancel={() => setScreen(exists ? "welcome" : null)} />;
    if (!exists || screen === "welcome") {
      return <Welcome onCreate={() => setScreen("setup")} onOpen={() => setScreen("open")} onAccount={exists && U.mobile ? null : () => setScreen("account")} onBack={exists ? Object.assign(back, { label: act.lockInfo().name }) : null} />;
    }
    if (!S.session.unlocked) {
      if (screen === "recover") return <Recovery onDone={back} onCancel={back} />;
      return <Lock onRecover={() => setScreen("recover")} onWelcome={() => setScreen("welcome")} theme={base} onTheme={onTheme} />;
    }
    if (!S.disk) return <Boot />;
    return <Shell theme={base} onTheme={onTheme} />;
  };
  const view = gate();
  return <>{view}<PairHost /><ApprovalHost /><KeysHost />{view.type !== Shell && <ToastHost />}</>;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
