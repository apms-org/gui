import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { Card, Head } from "./common.jsx";
import { noticeText } from "./security.jsx";

const PENDING = { scan: null, history: null };

export function Maintenance() {
  const disk = useStore((s) => s.disk);
  // Both checks only read, so they run when the page opens and after each change.
  const [check, setCheck] = React.useState(PENDING);
  const [run, setRun] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    act.cleanupScan().then((r) => { if (live) setCheck((c) => ({ ...c, scan: r })); });
    act.verify().then((r) => { if (live) setCheck((c) => ({ ...c, history: r })); });
    return () => { live = false; };
  }, [disk.meta.modified, disk.items.length, disk.commits.length, run]);
  const versions = disk.commits.filter((c) => c.snapshot);
  const oldest = versions[versions.length - 1];
  return (
    <>
      <Head title="Maintenance" description="Check the vault for problems and clear out old versions of it." cli="pm cleanup" />
      <Card title="Vault check" flush actions={<A.Button size="sm" icon="refresh-cw" loading={!check.scan || !check.history} onClick={() => { setCheck(PENDING); setRun(run + 1); }}>Check again</A.Button>}>
        <ItemsCheck result={check.scan} readonly={disk.readonly} />
        <HistoryCheck result={check.history} />
      </Card>
      <Card title="Saved versions" flush description="APM keeps a copy of the vault each time it changes, so you can go back."
        actions={<A.Button size="sm" onClick={() => ui.go({ view: "history" })}>Open History</A.Button>}>
        <A.SettingRow title="Space used" description={oldest ? U.n(versions.length, "version") + " since " + U.date(oldest.ts) : "No saved versions yet."}><span className="mono">{U.bytes(versions.reduce((n, c) => n + (c.bytes || 0), 0))}</span></A.SettingRow>
        <A.SettingRow title="Clear old versions" description="Keep the newest and delete the rest. Your items stay as they are."><A.Button size="sm" onClick={() => ui.open("squash")} disabled={disk.commits.length < 2 || disk.readonly}>Clear…</A.Button></A.SettingRow>
      </Card>
      <Card danger flush>
        <A.SettingRow danger title="Destroy this vault" description={<>{U.os("Deletes the vault and all its saved versions from this Mac. There is no undo.")} <A.Button variant="link" onClick={() => act.backup()}>Save a backup first</A.Button></>}><A.Button size="sm" variant="danger" onClick={() => ui.open("destroy")} disabled={disk.readonly}>Destroy vault…</A.Button></A.SettingRow>
      </Card>
    </>
  );
}

function ItemsCheck({ result, readonly }) {
  if (!result) return <A.SettingRow title="Items" description="Checking…" />;
  if (!result.ok) return <A.SettingRow title="Items" description={result.error}><A.Status tone="warning">Not checked</A.Status></A.SettingRow>;
  const issues = result.issues || [];
  if (!issues.length) return <A.SettingRow title="Items" description="No empty names, broken codes or missing spaces."><A.Status tone="success">No problems</A.Status></A.SettingRow>;
  const more = issues.length - 1;
  return <A.SettingRow title={U.n(issues.length, "problem") + " with your items"} description={issues[0].title + (more ? ", and " + more + " more" : "") + "."}><A.Button size="sm" variant="primary" onClick={() => ui.open("cleanup")} disabled={readonly}>Review</A.Button></A.SettingRow>;
}

function HistoryCheck({ result }) {
  if (!result) return <A.SettingRow title="History" description="Checking…" />;
  // verify answers ok: false both when the check fails to run and when a signature is broken.
  if (result.total == null) return <A.SettingRow title="History" description={result.error}><A.Status tone="warning">Not checked</A.Status></A.SettingRow>;
  if (!result.total) return <A.SettingRow title="History" description="No saved versions yet." />;
  const bad = result.total - result.good;
  if (bad) return <A.SettingRow title="History" description={U.os(bad + " of " + U.n(result.total, "saved version") + " on this Mac " + (bad === 1 ? "has" : "have") + " a broken signature. Something other than APM may have changed the history.")}><A.Status tone="danger">Signature broken</A.Status></A.SettingRow>;
  return <A.SettingRow title="History" description={U.os("Signatures match on " + (result.total === 1 ? "the 1 saved version" : "all " + result.total + " saved versions") + " on this Mac.")}><A.Status tone="success">Verified</A.Status></A.SettingRow>;
}

function DestroyDialog({ onClose }) {
  const disk = useStore((s) => s.disk);
  const [typed, setTyped] = React.useState("");
  const [phase, setPhase] = React.useState("ask");
  const [err, setErr] = React.useState(null);
  const go = async () => { setPhase("run"); setErr(null); const r = await act.destroy(disk.meta.name); if (!r.ok) { setPhase("ask"); setErr(r.error); return; } ui.close(); };
  return (
    <A.Dialog open onClose={phase === "run" ? undefined : onClose} size="sm" icon="triangle-alert" tone="danger" title={"Destroy “" + disk.meta.name + "”?"} description={U.n(disk.items.length, "item") + " and " + U.n(disk.commits.length, "saved version") + U.os(" are deleted from this Mac. There is no undo.") + " " + noticeText(disk.meta)}
      footer={phase === "ask" ? <><A.Button onClick={onClose}>Cancel</A.Button><A.Button variant="danger" disabled={typed !== disk.meta.name} onClick={go}>Destroy vault</A.Button></> : null}>
      {phase === "ask" ? (
        <div className="stack-12">
          <A.Input label={<span>Type <b><A.Code>{disk.meta.name}</A.Code></b> to confirm</span>} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} autoFocus />
          {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
        </div>
      ) : <div className="destroy-run"><A.Spinner size={16} /><span>Deleting the vault and its saved versions…</span></div>}
    </A.Dialog>
  );
}

register("destroy", DestroyDialog);
