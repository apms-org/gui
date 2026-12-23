import { A } from "../lib/ds.js";
import { A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";

const home = (p) => String(p || "").replace(/^\/Users\/[^/]+/, "~");

// Checks the pm a terminal runs each time this page opens: install it if there
// is none, update an older one in one click, or just say it is up to date.
export function PmCommand({ app }) {
  const [cli, setCli] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const refresh = React.useCallback(async () => {
    try { setCli((await app.cliStatus()) || { supported: false }); }
    catch (e) { setCli({ supported: false, reason: (e && e.message) || "Could not check the pm command." }); }
  }, [app]);
  React.useEffect(() => { refresh(); }, [refresh]);
  const run = async (kind) => {
    setBusy(true);
    try {
      if (kind === "install") { await app.installCli(); ui.toast({ title: "Installed the pm command", description: "Open a new terminal window and run pm.", icon: "terminal" }); }
      else { await app.updateCli(); ui.toast({ title: "Updated pm to " + cli.version, description: "Your terminal now runs this app's engine.", icon: "terminal" }); }
    } catch (e) {
      if (!(e && e.code === "cancelled")) ui.toast({ title: (e && e.message) || "Could not " + kind + " the pm command.", tone: "danger", icon: "triangle-alert", duration: 4200 });
    }
    setBusy(false);
    refresh();
  };
  const found = (cli && cli.found) || {};
  const at = <A.Code>{home(found.path)}</A.Code>;
  let description, action = null;
  if (!cli) description = "Checking…";
  else if (!cli.supported) description = cli.reason || "Not available on this system.";
  else if (cli.state === "missing") {
    description = "Not installed. Adds pm to your terminal, linked to this app, so updating APM updates it too.";
    action = <A.Button size="sm" variant="primary" icon="terminal" loading={busy} onClick={() => run("install")}>Install pm</A.Button>;
  } else if (cli.state === "outdated") {
    description = <span>{found.version ? "pm " + found.version : "An older pm"} is installed at {at}. This app has {cli.version}.</span>;
    action = <A.Button size="sm" variant="primary" icon="refresh-cw" loading={busy} onClick={() => run("update")}>Update pm</A.Button>;
  } else if (cli.state === "homebrew") {
    description = <span>pm {found.version} from Homebrew is at {at}. This app has {cli.version}. Homebrew manages it, so upgrade it there.</span>;
    action = <A.Button size="sm" icon="copy" onClick={() => { act.copyValue("brew upgrade pm"); ui.toast({ title: "Copied brew upgrade pm", description: "Run it in a terminal.", tone: "neutral", icon: "copy" }); }}>Copy command</A.Button>;
  } else if (cli.state === "newer") {
    description = <span>pm {found.version} at {at} is newer than this app ({cli.version}). Update APM to match it.</span>;
    action = <A.Status tone="warning">Newer than APM</A.Status>;
  } else {
    description = <span>pm {cli.version}{found.path ? <> at {at}</> : null}.</span>;
    action = <A.Status tone="success">Up to date</A.Status>;
  }
  return <A.SettingRow icon="terminal" title="pm command" description={description}>{action}</A.SettingRow>;
}
