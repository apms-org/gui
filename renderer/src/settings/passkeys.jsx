import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { Card, Head, Masked, useNow } from "./common.jsx";

const cx = U.cx;
const LIVE_MS = 120000;
const activeFor = (ts, now) => { const a = U.ago(ts, now); return a === "now" ? "active now" : /^\d/.test(a) ? "active " + a + " ago" : "active " + a; };

export function Passkeys() {
  const disk = useStore((s) => s.disk);
  const b = disk.bridge;
  const now = useNow(15000);
  const seen = act.bridgeSeen();
  const live = !!(seen && now - seen.ts < LIVE_MS);
  React.useEffect(() => { act.bridgeInfo(); }, []);
  return (
    <>
      <Head title="Browser extension" description="APM for Chrome fills logins, one-time codes and passkeys from this vault. It talks to this app over a loopback bridge, or to pm when the app is closed, and cannot decrypt anything on its own." />
      <Card flush>
        <A.SettingRow icon="globe" title={seen ? seen.client || "A browser" : "No browser connected yet"} description={seen ? (live ? "Active now" : "Last active " + activeFor(seen.ts, now)) : "Install APM for Chrome and connect it with the code it shows."}>
          <A.Status tone={live ? "success" : "neutral"}>{live ? "Active" : seen ? "Idle" : "Not connected"}</A.Status>
        </A.SettingRow>
        <A.SettingRow icon="server" title={b.running ? <>Listening on <A.Code>127.0.0.1:{b.port}</A.Code></> : <>Not running on <A.Code>127.0.0.1:{b.port}</A.Code></>} description={b.running ? "Loopback only. A browser needs your approval here before it can read anything." : "Another app may be using this port. Quit it and restart APM."}>
          <A.Status tone={b.running ? "success" : "neutral"}>{b.running ? "Running" : "Stopped"}</A.Status>
        </A.SettingRow>
        <A.SettingRow icon="key-round" title="Pairing token" description={<>For a browser that cannot connect with a code: paste it in the extension's options. Rotating it disconnects every browser. <Masked value={b.token} keep={6} /></>}>
          <A.Button size="sm" icon="refresh-ccw" onClick={() => ui.open("confirm", { title: "Rotate the pairing token?", description: "Every browser using the old token is disconnected until you connect it again.", icon: "refresh-ccw", confirm: "Rotate token", onConfirm: async () => { const r = await act.bridgeRotate(); if (r.ok) ui.toast({ title: "Pairing token rotated" }); } })}>Rotate</A.Button>
        </A.SettingRow>
      </Card>
    </>
  );
}
