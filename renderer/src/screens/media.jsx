import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { Cli } from "../ui/kit.jsx";
import { ContextMenu } from "./vault.jsx";

// The Vault: photos, videos and audio. pm encrypts and stores the files
// (inside vault.dat, or as encrypted chunks in APM Cloud when signed in);
// this screen lists them, adds files by path and shows them through the
// apm-media:// stream (electron/media.js). Laid out like Apple Photos and
// Google Photos: filter tabs, a square grid, a dark full-window viewer.

const api = window.apm;
const WEB = !!(api && api.mode === "web");
// The web harness has no custom protocol; scripts/web-bridge.mjs serves the
// same Range requests under /media/.
export const mediaUrl = (id) => (WEB ? "/media/" : "apm-media://item/") + encodeURIComponent(id);
const pickedUrl = (path) => (WEB ? "/picked?path=" : "apm-media://picked/?path=") + encodeURIComponent(path);

const TABS = [
  { value: "all", label: "All", empty: "No files in the Vault yet" },
  { value: "photo", label: "Photos", empty: "No photos yet" },
  { value: "video", label: "Videos", empty: "No videos yet" },
  { value: "audio", label: "Audio", empty: "No audio yet" }
];
const FILTERS = [{ name: "Photos, videos and audio", extensions: ["jpg", "jpeg", "png", "gif", "webp", "heic", "mp4", "m4v", "mov", "webm", "mp3", "m4a", "wav", "aac", "flac", "ogg"] }];
const VIDEO = /\.(mp4|m4v|mov|webm|mkv)$/i;
const THUMB_EDGE = 320;
const THUMB_MAX = 96 * 1024;

// Files opened with their own password since the last unlock. pm keeps the
// key until the vault locks, so this resets with each unlock.
const opened = new Set();
let openedFor = 0;

// A frame a second in (or a tenth of a short clip) as a base64 JPEG of at
// most 96 KiB, for media.add's thumb. null when the video won't load.
export function videoThumb(src) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    let done = false;
    const finish = (out) => { if (done) return; done = true; clearTimeout(timer); v.removeAttribute("src"); v.load(); resolve(out); };
    const timer = setTimeout(() => finish(null), 8000);
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.preload = "auto";
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 0) * 0.1); };
    v.onseeked = () => {
      try {
        const k = Math.min(1, THUMB_EDGE / Math.max(v.videoWidth, v.videoHeight, 1));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(v.videoWidth * k));
        c.height = Math.max(1, Math.round(v.videoHeight * k));
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        let q = 0.78;
        let url = c.toDataURL("image/jpeg", q);
        while (url.length * 0.75 > THUMB_MAX && q > 0.3) { q -= 0.12; url = c.toDataURL("image/jpeg", q); }
        finish(url.slice(url.indexOf(",") + 1));
      } catch (e) { finish(null); }
    };
    v.onerror = () => finish(null);
    v.src = src;
  });
}

const uploadDetail = (p) => {
  if (!p) return "Waiting";
  const pct = p.total ? " " + Math.round((p.done / p.total) * 100) + "%" : "";
  return (p.phase === "uploading" ? "Uploading" : "Encrypting") + pct;
};

export function Media() {
  const m = useStore((s) => s.media);
  const status = useStore((s) => s.status) || {};
  const readonly = useStore((s) => !!(s.disk && s.disk.readonly) || s.session.readonly);
  const [tab, setTab] = React.useState("all");
  const [viewing, setViewing] = React.useState(null);
  const [ctx, setCtx] = React.useState(null);
  const [queue, setQueue] = React.useState([]);
  const [problem, setProblem] = React.useState(null);
  const [over, setOver] = React.useState(false);
  const depth = React.useRef(0);
  const running = React.useRef(false);
  const unlockedAt = useStore((s) => s.session.unlockedAt);
  if (openedFor !== unlockedAt) { opened.clear(); openedFor = unlockedAt; }
  React.useEffect(() => { act.mediaList(); }, []);

  // One file at a time, so media.progress always belongs to the first.
  React.useEffect(() => {
    if (running.current || !queue.length) return;
    running.current = true;
    const job = queue[0];
    (async () => {
      const thumb = job.video ? await videoThumb(job.src) : null;
      const r = await act.mediaAdd(job.path, Object.assign({}, job.mime ? { mime: job.mime } : {}, thumb ? { thumb } : {}));
      if (job.blob) URL.revokeObjectURL(job.src);
      if (!r.ok) {
        setProblem({ code: r.code, text: r.error, name: job.name });
        // Nothing after a full quota or a lost connection can go through either.
        if (r.code === "quota_exceeded" || r.code === "offline") { running.current = false; setQueue([]); return; }
      }
      running.current = false;
      setQueue((q) => q.slice(1));
    })();
  }, [queue]);

  if (m.supported === false) {
    return <Page><A.EmptyState icon="images" title="The Vault needs a newer pm">Update APM to keep photos, videos and audio in your vault.</A.EmptyState></Page>;
  }

  const gated = m.lock.mode !== "none" && !m.lock.open;
  const touchId = !!(status.touchId && status.touchId.configured && status.touchId.available);
  if (gated) return <Page><Gate mode={m.lock.mode} touchId={touchId} /></Page>;

  const enqueue = (files) => {
    if (readonly) { ui.toast({ title: "This session is read-only", tone: "neutral", icon: "eye" }); return; }
    setProblem(null);
    setQueue((q) => q.concat(files.map((f) => Object.assign({ key: U.uid() }, f))));
  };
  const choose = async () => {
    const paths = await api.dialog.open({ title: "Add to the Vault", multi: true, filters: FILTERS });
    if (paths && paths.length) enqueue(paths.map((p) => ({ path: p, name: p.split(/[\\/]/).pop(), video: VIDEO.test(p), src: pickedUrl(p) })));
  };
  const drop = (e) => {
    e.preventDefault(); depth.current = 0; setOver(false);
    const list = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter((f) => !f.type || /^(image|video|audio)\//.test(f.type));
    if (!list.length) return;
    const pathFor = api.files && api.files.pathFor;
    const files = list.map((f) => ({ file: f, path: pathFor ? pathFor(f) : "" })).filter((x) => x.path);
    if (!files.length) { ui.toast({ title: "Use Add files here", description: "Dropping files works in the APM app.", tone: "neutral", icon: "upload" }); return; }
    enqueue(files.map(({ file, path }) => {
      const video = /^video\//.test(file.type) || VIDEO.test(path);
      return { path, name: file.name, mime: file.type || undefined, video, blob: video, src: video ? URL.createObjectURL(file) : null };
    }));
  };
  const dnd = readonly ? {} : {
    onDragEnter: (e) => { if (!Array.from(e.dataTransfer.types || []).includes("Files")) return; e.preventDefault(); depth.current++; setOver(true); },
    onDragOver: (e) => { if (!over) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; },
    onDragLeave: () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); },
    onDrop: drop
  };

  const counts = { all: m.items.length };
  m.items.forEach((x) => { counts[x.type] = (counts[x.type] || 0) + 1; });
  const shown = tab === "all" ? m.items : m.items.filter((x) => x.type === tab);
  const cloud = m.storage === "cloud";
  const lockable = m.lock.mode !== "none";
  const cur = TABS.find((t) => t.value === tab);
  return (
    <Page dnd={dnd} over={over}>
      <A.PageHeader size="lg" title="Vault"
        description={cloud ? "Photos, videos and audio, encrypted on this device and stored in APM Cloud." : "Photos, videos and audio, encrypted inside this vault on this device."}
        actions={<>
          {lockable && <A.IconButton icon="lock" label="Lock the Vault" variant="secondary" size="md" onClick={() => act.mediaLockGate()} />}
          <A.Button size="sm" variant="primary" icon="plus" onClick={choose} disabled={readonly}>Add files</A.Button>
        </>}>
        <Cli cmd="pm vault add" />
      </A.PageHeader>
      {problem && <Problem p={problem} onClose={() => setProblem(null)} />}
      <div className="media-bar">
        <A.Tabs label="Show" items={TABS.map((t) => ({ value: t.value, label: t.label, count: counts[t.value] || 0 }))} value={tab} onChange={setTab} />
        {cloud && m.usage && <A.UsageMeter className="media-usage" used={m.usage.used} quota={m.usage.quota} />}
      </div>
      {!m.loaded ? <A.Spinner block label="Loading the Vault" />
        : !shown.length && !queue.length ? (
          <A.EmptyState icon={tab === "all" ? "images" : tab === "photo" ? "image" : tab === "video" ? "video" : "music"} title={cur.empty}
            action={tab === "all" && !readonly ? <A.Button size="sm" icon="upload" onClick={choose}>Choose files</A.Button> : null}>
            {tab === "all" ? (WEB ? "Add photos, videos and audio." : "Add photos, videos and audio, or drop them on this window.") + (cloud ? " Each one is encrypted on this device before it goes to APM Cloud." : " Each one is encrypted into vault.dat on this device.") : "Files you add show up under All and here."}
          </A.EmptyState>
        ) : (
          <A.MediaGrid label={cur.label} min={168}>
            {queue.map((j, i) => <A.MediaTile key={j.key} type={j.video ? "video" : "photo"} name={j.name} detail={i === 0 ? uploadDetail(m.progress) : "Waiting"} progress={i === 0 && m.progress && m.progress.total ? m.progress.done / m.progress.total : i === 0 ? 0 : null} />)}
            {shown.map((it) => <A.MediaTile key={it.id} type={it.type} name={it.name} thumb={it.thumb} locked={it.locked} size={it.size} duration={it.duration || undefined}
              onOpen={() => setViewing(it.id)} onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, it }); }}
              menu={<FileMenu it={it} readonly={readonly} onOpen={() => setViewing(it.id)} />} />)}
          </A.MediaGrid>
        )}
      {ctx && <ContextMenu x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} items={fileItems(ctx.it, readonly, () => setViewing(ctx.it.id))} />}
      {viewing && <Viewer id={viewing} list={shown.length ? shown : m.items} storage={m.storage} readonly={readonly} onMove={setViewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function Page({ dnd, over, children }) {
  return (
    <div className="page media-page" {...(dnd || {})}>
      <div className="page-bar drag" />
      <div className="page-inner">{children}</div>
      {over && <div className="media-drop" aria-hidden="true"><div><A.Icon name="upload" size={20} /><b>Drop to add to the Vault</b><span>Encrypted before it's stored</span></div></div>}
    </div>
  );
}

function Problem({ p, onClose }) {
  const full = p.code === "quota_exceeded";
  const off = p.code === "offline";
  const title = full ? "APM Cloud storage is full" : off ? "You're offline" : "Couldn't add " + p.name;
  const body = full ? p.text + " " + p.name + " and the files after it weren't added." : off ? "APM can't reach APM Cloud, so " + p.name + " wasn't added. Try again when you're back online." : p.text;
  return <A.Callout className="media-problem" tone={full ? "danger" : "warning"} title={title} action={<A.Button size="sm" variant="ghost" onClick={onClose}>Dismiss</A.Button>}>{body}</A.Callout>;
}

function fileActions(it, readonly) {
  const pw = it.locked
    ? [{ label: "Change password", icon: "key-round", onSelect: () => ui.open("media-password", { item: it, mode: "change" }) },
      { label: "Remove password", icon: "lock-open", onSelect: () => ui.open("media-password", { item: it, mode: "remove" }) }]
    : [{ label: "Set password", icon: "key-round", onSelect: () => ui.open("media-password", { item: it, mode: "set" }) }];
  const edit = readonly ? [] : [{ label: "Rename", icon: "pencil", onSelect: () => ui.open("media-rename", { item: it }) }].concat(pw);
  return edit.concat([{ label: "Export", icon: "download", onSelect: () => act.mediaExport(it) }])
    .concat(readonly ? [] : [{ label: "Delete", icon: "trash-2", danger: true, onSelect: () => confirmDelete(it) }]);
}

// The ellipsis menu and the right-click menu offer the same actions.
function fileItems(it, readonly, onOpen) {
  return [{ label: "Open", icon: "maximize-2", onSelect: onOpen }].concat(fileActions(it, readonly));
}

function FileMenu({ it, readonly, onOpen }) {
  return <A.Menu align="end" width={200} label={"Actions for " + it.name} trigger={<A.IconButton icon="ellipsis" label={"More for " + it.name} tip={false} />}
    items={fileItems(it, readonly, onOpen)} />;
}

function confirmDelete(it, after) {
  ui.open("confirm", {
    title: "Delete “" + it.name + "”?", icon: "trash-2", tone: "danger", confirm: "Delete file",
    description: (it.remote ? "It's removed from this vault and from APM Cloud on all your devices." : "It's removed from this vault.") + " History can't bring it back.",
    onConfirm: async () => { const r = await act.mediaDelete(it.id); if (r.ok) { ui.toast({ title: "Deleted " + it.name, tone: "neutral", icon: "trash-2" }); if (after) after(); } else ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert" }); }
  });
}

function Viewer({ id, list, storage, readonly, onMove, onClose }) {
  const i = list.findIndex((x) => x.id === id);
  const it = list[i];
  const [failed, setFailed] = React.useState(false);
  const [open, setOpen] = React.useState(() => !!(it && (!it.locked || opened.has(it.id))));
  React.useEffect(() => { setFailed(false); setOpen(!!(it && (!it.locked || opened.has(it.id)))); }, [id, it && it.locked]);
  React.useEffect(() => { if (!it) onClose(); }, [it]);
  if (!it) return null;
  const prev = i > 0 ? () => onMove(list[i - 1].id) : undefined;
  const next = i < list.length - 1 ? () => onMove(list[i + 1].id) : undefined;
  const kind = it.type === "photo" ? "image" : it.type;
  const info = (
    <div className="stack-16">
      <A.KeyValueList>
        <A.KeyValue label="Name">{it.name}</A.KeyValue>
        {it.fileName && it.fileName !== it.name && <A.KeyValue label="File" mono>{it.fileName}</A.KeyValue>}
        <A.KeyValue label="Type" mono>{it.mime || it.type}</A.KeyValue>
        <A.KeyValue label="Size">{U.size(it.size)}</A.KeyValue>
        {it.addedAt > 0 && <A.KeyValue label="Added">{U.dateTime(it.addedAt)}</A.KeyValue>}
        <A.KeyValue label="Stored">{it.remote ? "APM Cloud, encrypted" : "In vault.dat on this device"}</A.KeyValue>
        <A.KeyValue label="Own password">{it.locked ? "Yes, Argon2id" : "No"}</A.KeyValue>
      </A.KeyValueList>
      <span className="mono-small muted">XChaCha20-Poly1305 · 4 MiB chunks</span>
    </div>
  );
  const menuItems = fileActions(it, readonly).filter((x) => x.label !== "Export").map((x) => x.label === "Delete" ? Object.assign({}, x, { onSelect: () => confirmDelete(it) }) : x);
  const actions = <>
    <A.IconButton icon="download" label="Export" size="md" onClick={() => act.mediaExport(it)} />
    <A.Menu align="end" width={200} label={"Actions for " + it.name} trigger={<A.IconButton icon="ellipsis" label="More" size="md" tip={false} />} items={menuItems} />
  </>;
  return (
    <A.MediaViewer src={mediaUrl(it.id)} kind={kind} name={it.name} meta={U.size(it.size)} position={list.length > 1 ? (i + 1) + " of " + list.length : null}
      info={info} actions={actions} onClose={onClose} onPrev={prev} onNext={next} onError={() => setFailed(true)}>
      {!open ? <FileUnlock it={it} onOpen={() => { opened.add(it.id); setOpen(true); }} />
        : failed ? <A.EmptyState className="media-viewer-empty" icon="triangle-alert" title="This file didn't open">{it.remote ? "APM couldn't get it from APM Cloud. Check your connection and try again." : "pm couldn't decrypt it. Try again, or export it to check the file."}</A.EmptyState>
        : null}
    </A.MediaViewer>
  );
}

// A file with its own password opens only after that password unwraps its key.
function FileUnlock({ it, onOpen }) {
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [shake, setShake] = React.useState(0);
  const go = async (pw) => {
    if (!pw || busy) return;
    setBusy(true); setErr(null);
    const r = await act.mediaUnlockFile(it.id, pw);
    setBusy(false);
    if (r.ok) onOpen(); else { setErr(r.code === "wrong_password" ? "That password isn't right." : r.error); setShake((n) => n + 1); }
  };
  return (
    <div className="media-file-lock">
      <A.LockGate title={"“" + it.name + "” has its own password"} description="Enter it to decrypt this file. APM can't recover it for you."
        mode="password" placeholder="File password" onSubmit={go} busy={busy} error={err} shakeKey={shake} footnote="Argon2id unwraps the file key on this device." />
    </div>
  );
}

function Gate({ mode, touchId }) {
  const [busy, setBusy] = React.useState(false);
  const [scanning, setScanning] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [shake, setShake] = React.useState(0);
  const fail = (r) => { setErr(r.code === "wrong_password" ? "That password isn't right." : r.error); setShake((n) => n + 1); };
  const submit = async (pw) => {
    if (!pw || busy) return;
    setBusy(true); setErr(null);
    const r = await act.mediaUnlockGate({ password: pw });
    setBusy(false);
    if (!r.ok) fail(r);
  };
  // Same Touch ID as the lock screen: pm asks the app for the fingerprint
  // check, then opens the gate.
  const touch = async () => {
    if (scanning) return;
    setScanning(true); setErr(null);
    const r = await act.mediaUnlockGate({ biometric: true });
    setScanning(false);
    if (r.ok || r.code === "touchid_cancelled") return;
    setErr(r.code === "touchid_failed" ? U.os("Touch ID did not recognise that fingerprint. Enter your master password.") : r.error);
  };
  return (
    <div className="media-gate">
      <A.LockGate mode={mode} touchId={touchId} scanning={scanning} onTouchId={touch} onSubmit={submit} busy={busy} error={err} shakeKey={shake}
        touchLabel={U.os("Unlock with Touch ID")}
        description={mode === "password" ? "Enter the Vault password to see your photos, videos and audio." : touchId ? U.os("Use Touch ID or your master password to see your photos, videos and audio.") : "Enter your master password to see your photos, videos and audio."}
        footnote="This lock hides the Vault in APM. It doesn't encrypt files again; a file's own password does." />
    </div>
  );
}

function RenameDialog({ item, onClose }) {
  const [name, setName] = React.useState(item.name);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const ok = name.trim() && name.trim() !== item.name;
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const r = await act.mediaRename(item.id, name);
    setBusy(false);
    if (r.ok) { ui.toast({ title: "Renamed to " + name.trim() }); onClose(); } else setErr(r.error);
  };
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon="pencil" title="Rename file"
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!ok} onClick={save}>Rename</A.Button></>}>
      <div className="stack-12">
        <A.Input label="Name" value={name} onChange={(e) => setName(e.target.value.slice(0, 200))} onKeyDown={(e) => { if (e.key === "Enter") save(); }} autoFocus />
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("media-rename", RenameDialog);

// Set, change or remove a file's own password. It is real encryption: the
// file key is wrapped with Argon2id of the password, so a forgotten one
// can't be recovered.
function FilePasswordDialog({ item, mode, onClose }) {
  const [current, setCurrent] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const remove = mode === "remove";
  const needCurrent = mode !== "set";
  const mismatch = !remove && again && pw !== again;
  const ok = (!needCurrent || current) && (remove || (pw && pw === again));
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true); setErr(null);
    const r = await act.mediaSetFilePassword(item.id, remove ? null : pw, needCurrent ? current : undefined);
    setBusy(false);
    if (!r.ok) { setErr(r.code === "wrong_password" ? "That isn't the file's current password." : r.error); return; }
    if (!remove) opened.delete(item.id);
    ui.toast({ title: remove ? "Removed the password from " + item.name : mode === "set" ? "Set a password on " + item.name : "Changed the password on " + item.name, icon: remove ? "lock-open" : "lock" });
    onClose();
  };
  const title = remove ? "Remove the file password?" : mode === "set" ? "Set a file password" : "Change the file password";
  const description = remove ? "“" + item.name + "” will open with the rest of the Vault again, and gets its thumbnail back." : "“" + item.name + "” is encrypted again with a key only this password opens. APM can't recover it if you forget it, and the file has no thumbnail while it has a password.";
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon={remove ? "lock-open" : "key-round"} title={title} description={description}
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!ok} onClick={save}>{remove ? "Remove password" : mode === "set" ? "Set password" : "Change password"}</A.Button></>}>
      <div className="stack-12">
        {needCurrent && <A.Input label="Current file password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="off" autoFocus />}
        {!remove && <A.Input label="New file password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus={!needCurrent} />}
        {!remove && <A.Input label="Type it again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} autoComplete="new-password" invalid={!!mismatch} hint={mismatch ? "The passwords don't match." : null} hintTone={mismatch ? "danger" : undefined} />}
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("media-password", FilePasswordDialog);
