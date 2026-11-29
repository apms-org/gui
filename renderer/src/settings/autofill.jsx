import { A } from "../lib/ds.js";
import { ui } from "../lib/ui.js";
import { Card, Head } from "./common.jsx";

const host = () => (window.apm && (window.apm.android || window.apm.ios)) || null;

// Phones only: APM as the phone's autofill service. On Android, also
// Chrome's switch that lets a third-party service fill web pages.
export function Autofill() {
  const [st, setSt] = React.useState(null);
  const refresh = React.useCallback(() => {
    const h = host();
    if (!h) return;
    h.autofill().then(setSt, () => setSt({ supported: false }));
  }, []);
  React.useEffect(() => {
    refresh();
    const f = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [refresh]);
  const run = (fn) => fn().catch((e) => ui.toast({ title: (e && e.message) || "Could not open settings", tone: "danger" }));
  const head = <Head title="Autofill" description="Fill logins into apps and websites." />;
  if (!st) return head;
  return (
    <>
      {head}
      <Card flush>
        <A.SettingRow icon="key-round" title="Autofill with APM" description={st.enabled ? "On" : "Off"}>
          <A.Button size="sm" variant={st.enabled ? "secondary" : "primary"} disabled={!st.supported} onClick={() => run(host().enableAutofill)}>{st.enabled ? "Change" : "Turn on"}</A.Button>
        </A.SettingRow>
        {st.chrome !== -1 && (
          <A.SettingRow icon="globe" title="Chrome" description={st.chrome === 1 ? "On" : "Off"}>
            {st.chrome !== 1 && <A.Button size="sm" variant="secondary" onClick={() => run(host().openChromeAutofill)}>Turn on</A.Button>}
          </A.SettingRow>
        )}
      </Card>
    </>
  );
}
