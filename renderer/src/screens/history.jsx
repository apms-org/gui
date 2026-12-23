import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { getType, TYPES } from "../lib/types.js";

const TYPE_IDS = new Set(TYPES.map((t) => t.id));
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { Cli } from "../ui/kit.jsx";
import { undoLast } from "./shell.jsx";

// Audit entries that show up in Watchtower's Activity: wrong passwords and
// refused assistant requests (ANOMALY for older logs).
const ACTIVITY_ACTION = /ANOMALY|UNLOCK_FAILED|MCP_AUTH_FAILED|MCP_ASSISTANT_BLOCKED|MCP_ASSISTANT_DENIED|MCP_SCOPE_DENIED/;
const ALERT_ACTION = /FAILED|DENIED|BLOCKED|ANOMALY|DESTROYED/;
const ACTION_TONE = { SAVE: "neutral", UNDO: "accent", CHECKOUT: "accent", SQUASH: "warning", INIT: "success" };
// Wrong passwords are UNLOCK_FAILED and Watchtower writes WATCHTOWER_*,
// ACTIVITY_ACKNOWLEDGED, BREACH_CHECK, ITEM_MARKED and TRUST_VIEWED. ANOMALY is
// what older versions wrote for an odd-hour unlock; it stays so those match.
const AUDIT_GROUPS = [
  { value: "all", label: "All" },
  { value: "access", label: "Unlocks", test: (a) => /UNLOCK|LOCK|ANOMALY|READONLY|SESSION|EPHEMERAL/.test(a) },
  { value: "watchtower", label: "Watchtower", test: (a) => /WATCHTOWER|ACTIVITY|BREACH_CHECK|ITEM_MARKED|TRUST_VIEWED|ANOMALY/.test(a) },
  { value: "changes", label: "Changes", test: (a) => /SAVED|RESTORED|LGIT|PROFILE|SETTINGS|IMPORT|EXPORT|CLEANUP|PASSWORD|POLICY|INJECT/.test(a) },
  { value: "ai", label: "AI", test: (a) => /MCP/.test(a) },
  { value: "recovery", label: "Recovery", test: (a) => /RECOVERY|TOUCHID|MASTER|PASSKEY|BRIDGE/.test(a) }
];

export function History() {
  const disk = useStore((s) => s.disk);
  const [tab, setTab] = React.useState("versions");
  const [verify, setVerify] = React.useState(null);
  const head = disk.commits[0];
  const withSnap = disk.commits.filter((c) => c.snapshot);
  const snapBytes = withSnap.reduce((n, c) => n + (c.bytes || 0), 0);
  const runVerify = async () => { setVerify("running"); const r = await act.verify(); setVerify(r.ok ? r : { ok: false, good: 0, total: disk.commits.length }); };
  const undo = () => ui.open("confirm", { title: "Undo the last change?", description: "Restores the vault to the version before your most recent change. An UNDO commit is recorded, so you can redo it by restoring.", icon: "undo-2", confirm: "Undo", onConfirm: undoLast });
  const reset = () => ui.open("confirm", { title: "Reset to HEAD?", description: "Restores the latest snapshot over the current vault file. A CHECKOUT commit is recorded.", icon: "rotate-ccw", tone: "warning", confirm: "Reset to HEAD", onConfirm: async () => { const r = await act.checkout(head.id); ui.toast(r.ok ? { title: "Reset to HEAD" } : { title: r.error, tone: "danger" }); } });
  const prune = () => ui.open("confirm", { title: "Prune snapshots?", description: "Deletes snapshot files that no commit points to. Frees disk space. Commits are not affected.", icon: "eraser", confirm: "Prune", onConfirm: async () => { const r = await act.prune(); if (r.ok) ui.toast({ title: "Pruned " + (r.removed || 0) + " snapshot" + (r.removed === 1 ? "" : "s"), description: r.kept != null ? r.kept + " kept" : null }); } });
  return (
    <div className="page">
      <div className="page-bar drag" />
      <div className="page-inner" style={{ maxWidth: 900 }}>
        <A.PageHeader size="lg" title="History"
          description="Every save is a signed commit with an encrypted snapshot of the whole vault, so any change can be undone."
          actions={<>
            <A.Button size="sm" icon="undo-2" kbd={["⌘", "Z"]} onClick={undo} disabled={disk.commits.length < 2 || disk.readonly}>Undo last change</A.Button>
            <A.Menu align="end" width={220} trigger={<A.IconButton icon="ellipsis" label="More history actions" tip={false} variant="secondary" size="md" />} items={[
              { label: "Reset to HEAD", icon: "rotate-ccw", onSelect: reset },
              { label: "Clear old versions…", icon: "archive", onSelect: () => ui.open("squash") },
              { label: "Prune snapshots", icon: "eraser", onSelect: prune }
            ]} />
          </>}>
          <Cli cmd="pm lgit log" /><Cli cmd="pm lgit undo" />
        </A.PageHeader>
        <div className="hist-status">
          <div className="hist-stat"><A.Overline as="span">HEAD</A.Overline><span className="hist-stat-v"><A.Badge tone={head ? "success" : "neutral"} dot>{head ? head.action : "No commits"}</A.Badge><span className="mono-small">{head ? head.id.slice(-12) : "none"}</span></span><span className="hist-stat-s">{head ? "Latest commit " + U.agoLong(head.ts) : "Saves from pm and the app record commits"}</span></div>
          <div className="hist-stat"><A.Overline as="span">Chain</A.Overline><span className="hist-stat-v">{verify && verify !== "running" ? <A.Badge tone={verify.ok ? "success" : "danger"} icon={verify.ok ? "check-check" : "triangle-alert"}>{verify.good} of {verify.total} verified</A.Badge> : <A.Button size="sm" variant="ghost" icon="shield-check" loading={verify === "running"} onClick={runVerify}>Verify signatures</A.Button>}</span><span className="hist-stat-s">HMAC-SHA256 over each commit and its parent</span></div>
          <div className="hist-stat"><A.Overline as="span">Snapshots</A.Overline><span className="hist-stat-v"><b>{withSnap.length}</b><span className="muted">· {U.bytes(snapBytes)}</span></span><span className="hist-stat-s">{withSnap.length} of {disk.commits.length} commits can be restored</span></div>
        </div>
        <A.Tabs label="History" items={[{ value: "versions", label: "Commits", count: disk.commits.length }, { value: "audit", label: "Audit log", count: disk.audit.length }, { value: "events", label: "Vault events", count: disk.history.length }]} value={tab} onChange={setTab} />
        {tab === "versions" && <Commits />}
        {tab === "audit" && <Audit />}
        {tab === "events" && <Events />}
      </div>
    </div>
  );
}

function Commits() {
  const disk = useStore((s) => s.disk);
  const [open, setOpen] = React.useState(null);
  return (
    <A.Timeline className="hist-commits">
      {disk.commits.map((c, i) => {
        const has = !!c.snapshot;
        return (
          <A.TimelineItem key={c.id} current={i === 0} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)}
            summary={<>
              <A.Badge size="sm" tone={ACTION_TONE[c.action] || "neutral"}>{c.action}</A.Badge>
              <span className="commit-note">{c.note || "Saved"}</span>
              {i === 0 && <A.Badge size="sm" outline>HEAD</A.Badge>}
              <span className="grow" />
              <span className="mono-small muted">{c.id.slice(-12)}</span>
              <span className="commit-time">{U.ago(c.ts)}</span>
              <A.Icon name="check-check" size={13} className={c.verified ? "verified-ic" : "broken-ic"} />
            </>}
            actions={i > 0 && <><A.Button size="sm" icon="rotate-ccw" onClick={() => ui.open("confirm", { title: "Restore this version?", description: "The vault goes back to how it was on " + U.dateTime(c.ts) + ". A CHECKOUT commit is recorded, so this is undoable. The snapshot must decrypt with your current master password.", icon: "rotate-ccw", confirm: "Restore version", onConfirm: async () => { const r = await act.checkout(c.id); ui.toast(r.ok ? { title: "Vault restored to " + U.date(c.ts) } : { title: r.error, tone: "danger" }); } })} disabled={!has || disk.readonly}>Restore this version</A.Button>{!has && <span className="muted small">Snapshot was squashed. Only newer versions can be restored.</span>}</>}>
            <A.KeyValueList>
              <A.KeyValue label="Commit" mono>{c.id}</A.KeyValue>
              <A.KeyValue label="Time">{U.dateTime(c.ts)}</A.KeyValue>
              <A.KeyValue label="Data hash" mono>{c.dataHash ? c.dataHash.slice(0, 32) + "…" : "none"}</A.KeyValue>
              <A.KeyValue label="Parent hash" mono>{c.prevHash ? c.prevHash.slice(0, 32) + "…" : "none (root)"}</A.KeyValue>
              <A.KeyValue label="Snapshot" mono>{has ? "lgit_snapshots · " + U.bytes(c.bytes || 0) : "missing"}</A.KeyValue>
              <A.KeyValue label="Signature">{c.verified ? <A.Badge size="sm" tone="success" icon="check-check">Verified</A.Badge> : <A.Badge size="sm" tone="danger">Broken</A.Badge>}</A.KeyValue>
            </A.KeyValueList>
          </A.TimelineItem>
        );
      })}
    </A.Timeline>
  );
}

function Audit() {
  const disk = useStore((s) => s.disk);
  const [g, setG] = React.useState("all");
  const [q, setQ] = React.useState("");
  const G = AUDIT_GROUPS.find((x) => x.value === g);
  const rows = disk.audit.filter((e) => (!G.test || G.test(e.action)) && (!q || (e.action + " " + e.details + " " + e.who).toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="stack-12">
      <div className="audit-tools">
        <div className="chips">{AUDIT_GROUPS.map((x) => <A.Chip key={x.value} selected={g === x.value} onClick={() => setG(x.value)}>{x.label}</A.Chip>)}</div>
        <A.SearchField size="sm" placeholder="Filter events" value={q} onChange={setQ} shortcut={null} />
      </div>
      <A.Table className="audit" hover>
        {rows.length === 0 && <A.EmptyState icon="activity" title="No events match">Try another filter.</A.EmptyState>}
        {rows.slice(0, 200).map((e) => (
          <A.TableRow key={e.id} tone={ALERT_ACTION.test(e.action) ? "danger" : undefined}>
            <span className="audit-time">{U.dateTime(e.ts)}</span>
            <span className="audit-action mono-small">{e.action}</span>
            <span className="audit-details">{e.details || <span className="muted">No details</span>}{ACTIVITY_ACTION.test(e.action) && <> <A.Button variant="link" onClick={() => ui.go({ view: "watchtower", tab: "activity" })}>Review in Activity</A.Button></>}</span>
            <span className="audit-who mono-small">{e.who}</span>
            <A.Tooltip label={e.verified ? "Signature verified" : "Signature does not match"}><A.Icon name={e.verified ? "check-check" : "triangle-alert"} size={13} className={e.verified ? "verified-ic" : "broken-ic"} /></A.Tooltip>
          </A.TableRow>
        ))}
      </A.Table>
      <p className="help">Stored in <A.Code>audit.json</A.Code> in the APM config folder, a hash-chained file signed with a key kept outside the vault. Shared with pm.</p>
    </div>
  );
}

function Events() {
  const disk = useStore((s) => s.disk);
  const [a, setA] = React.useState("all");
  const rows = disk.history.filter((e) => a === "all" || e.action === a);
  return (
    <div className="stack-12">
      <div className="chips">{["all", "ADD", "EDIT", "RESTORE", "GET", "DEL"].map((x) => <A.Chip key={x} selected={a === x} onClick={() => setA(x)}>{x === "all" ? "All" : x}</A.Chip>)}</div>
      <A.Table className="audit" hover>
        {rows.slice(0, 200).map((e, i) => (
          <A.TableRow key={i}>
            <span className="audit-time">{U.dateTime(e.ts)}</span>
            <span><A.Badge size="sm" tone={e.action === "DEL" ? "danger" : e.action === "ADD" ? "success" : e.action === "MERGE" || e.action === "EDIT" || e.action === "RESTORE" ? "accent" : "neutral"}>{e.action}</A.Badge></span>
            <span className="audit-details">{e.identifier}</span>
            <span className="audit-who">{e.category === "space" ? "Space" : TYPE_IDS.has(e.category) ? getType(e.category).label : String(e.category || "").toLowerCase()}</span>
            <A.Icon name={e.verified === false ? "triangle-alert" : "check-check"} size={13} className={e.verified === false ? "broken-ic" : "verified-ic"} />
          </A.TableRow>
        ))}
      </A.Table>
      <p className="help">The in-vault history chain, written by the CLI and the app. It travels with the vault file.</p>
    </div>
  );
}

// pm lgit squash. One history file serves every vault on this computer, so the
// count comes from verify, which sees all of them.
function SquashDialog({ onClose }) {
  const disk = useStore((s) => s.disk);
  const own = disk.commits.length;
  const [total, setTotal] = React.useState(own);
  const [keep, setKeep] = React.useState(() => own > 10 ? 10 : Math.max(1, Math.ceil(own / 2)));
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { let live = true; act.verify().then((r) => { if (live && r.total) setTotal(r.total); }); return () => { live = false; }; }, []);
  const drop = Math.max(0, total - keep);
  const shared = total > own;
  const last = disk.commits[keep - 1];
  const clear = async () => { setBusy(true); const r = await act.squash(keep); setBusy(false); if (!r.ok) return; ui.toast({ title: "Deleted " + U.n(drop, "old version") }); onClose(); };
  return (
    <A.Dialog open onClose={onClose} size="sm" icon="history" title="Clear old versions" description="Deletes older copies of the vault for good. Your items stay as they are."
      footer={<><A.Button onClick={onClose}>Cancel</A.Button><A.Button variant="danger" disabled={!drop} loading={busy} onClick={clear}>{drop ? "Delete " + U.n(drop, "version") : "Nothing to delete"}</A.Button></>}>
      <A.Slider id="sq" title="Keep the newest" label="Versions to keep" min={1} max={Math.max(2, Math.min(100, total))} value={keep} onChange={setKeep} readout />
      {shared ? <A.Hint tone="warning" icon="triangle-alert">{U.os("Other vaults on this Mac share this history. APM keeps the newest " + keep + " across all of them.")}</A.Hint>
        : drop > 0 && last && <p className="help">You won’t be able to go back further than {U.dateTime(last.ts)}.</p>}
    </A.Dialog>
  );
}
register("squash", SquashDialog);
