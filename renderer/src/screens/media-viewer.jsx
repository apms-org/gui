import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { A as act } from "../lib/store.js";
import { mediaUrl, previewOnly, readAudio, wavePeaks, kindLabel, WAVE_MAX } from "../lib/media.js";
import { openedFiles, fileActions, exportFile } from "./media-actions.jsx";

// One Vault file over the whole window, with the rest of the list in the
// filmstrip. The bytes come through apm-media:// (electron/media.js), which
// decrypts a slice at a time.

const VIEWER_BARS = 140;

// The waveform of the open recording, or null while it loads or when the
// file is too large to decode.
function usePeaks(it, open) {
  const [peaks, setPeaks] = React.useState(null);
  React.useEffect(() => {
    setPeaks(null);
    if (!open || !it || it.type !== "audio" || it.size > WAVE_MAX) return;
    let live = true;
    readAudio(mediaUrl(it.id), WAVE_MAX).then((b) => wavePeaks(b, VIEWER_BARS)).then((r) => { if (live) setPeaks(r.peaks); }).catch(() => {});
    return () => { live = false; };
  }, [it && it.id, open]);
  return peaks;
}

export function Viewer({ id, list, readonly, onMove, onClose }) {
  const i = list.findIndex((x) => x.id === id);
  const it = list[i];
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const [seen, setSeen] = React.useState(null);
  const [open, setOpen] = React.useState(() => !!(it && (!it.locked || openedFiles.has(it.id))));
  React.useEffect(() => { setFailed(false); setAttempt(0); setSeen(null); setOpen(!!(it && (!it.locked || openedFiles.has(it.id)))); }, [id, it && it.locked]);
  // Prefetch immediate neighbors so stepping left/right opens from RAM.
  React.useEffect(() => {
    if (i < 0) return;
    const ids = [list[i + 1], list[i - 1], list[i + 2]]
      .filter((x) => x && x.remote && !x.locked && x.type === "photo")
      .map((x) => x.id);
    if (ids.length) act.mediaPrefetch(ids);
  }, [id, list]);
  // Deleting the open file moves on to its neighbor.
  const at = React.useRef(i);
  React.useEffect(() => {
    if (it) { at.current = i; return; }
    const next = list[Math.min(at.current, list.length - 1)];
    if (next) onMove(next.id); else onClose();
  }, [it]);
  const peaks = usePeaks(it, open);
  if (!it) return null;
  const go = (n) => (list[n] ? () => onMove(list[n].id) : undefined);
  const preview = previewOnly(it);
  const other = it.type === "file";
  const kind = kindLabel(it);
  const length = (seen && seen.duration) || it.duration;
  const src = other ? undefined : mediaUrl(it.id) + (attempt ? "?try=" + attempt : "");
  return (
    <A.MediaViewer src={src} kind={it.type === "photo" ? "image" : it.type} name={it.name} meta={[kind, U.size(it.size)].filter(Boolean).join(" · ")} position={list.length > 1 ? (i + 1) + " of " + list.length : null}
      placeholder={it.type === "audio" ? undefined : it.thumb || undefined} peaks={peaks}
      strip={list} current={it.id} onGo={onMove}
      onClose={onClose} onPrev={go(i - 1)} onNext={go(i + 1)} onMeta={setSeen} onError={() => setFailed(true)}
      info={<Info it={it} kind={kind} seen={seen} length={length} />}
      actions={<>
        <A.IconButton icon="download" label="Export" size="md" onClick={() => exportFile(it)} />
        <A.Menu align="end" width={200} label={"Actions for " + it.name} trigger={<A.IconButton icon="ellipsis" label="More" size="md" tip={false} />} items={fileActions(it, readonly).filter((x) => x.label !== "Export")} />
      </>}>
      {!open ? <FileUnlock key={it.id} it={it} onOpen={() => { openedFiles.add(it.id); setOpen(true); }} />
        : other ? <NoPreview it={it} kind={kind} />
        : failed && preview && it.thumb ? <Preview it={it} kind={kind} />
        : failed ? <Failed it={it} kind={kind} preview={preview} onRetry={() => { setFailed(false); setAttempt(attempt + 1); }} />
        : null}
    </A.MediaViewer>
  );
}

// PDFs, archives and binaries: nothing is rendered, the file is exported.
function NoPreview({ it, kind }) {
  return <A.EmptyState icon="file" title={it.fileName || it.name} action={<A.Button variant="primary" size="sm" icon="download" onClick={() => exportFile(it)}>Export</A.Button>}>{[kind, U.size(it.size)].filter(Boolean).join(" · ")}</A.EmptyState>;
}

function Info({ it, kind, seen, length }) {
  const size = seen && seen.width ? seen.width + " × " + seen.height : null;
  return (
    <div className="stack-24">
      <A.FactList>
        <A.Fact icon={{ photo: "image", video: "video", audio: "music" }[it.type] || "file"} title={it.fileName || it.name}>{[kind, size, length ? U.clock(length) : null, U.size(it.size)].filter(Boolean).join(" · ")}</A.Fact>
        {it.addedAt > 0 && <A.Fact icon="calendar" title={U.date(it.addedAt)}>{"Added at " + new Date(it.addedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</A.Fact>}
        {it.expiry && <A.Fact icon="clock" title={"Expires " + it.expiry}>Watchtower warns you before this date.</A.Fact>}
        {it.tags.length > 0 && <A.Fact icon="tag" title="Tags">{it.tags.join(", ")}</A.Fact>}
        {it.remote ? <A.Fact icon="cloud" title="In APM Cloud">Encrypted on this device before it was uploaded. APM Cloud can't read it.</A.Fact>
          : <A.Fact icon="hard-drive" title="On this device">Encrypted inside vault.dat.</A.Fact>}
        {it.locked ? <A.Fact icon="lock-keyhole" title="Has its own password">Nobody can open it without that password, even with the vault unlocked.</A.Fact>
          : <A.Fact icon="lock-open" title="No password of its own">It opens with the rest of the Vault.</A.Fact>}
      </A.FactList>
      {(it.remote || it.locked) && <span className="mono-small media-cipher">XChaCha20-Poly1305 · 4 MiB pieces</span>}
    </div>
  );
}

// HEIC and TIFF: Chromium can't draw them, so the thumbnail stands in.
function Preview({ it, kind }) {
  return (
    <div className="media-preview">
      <img src={it.thumb} alt={it.name} draggable={false} />
      <A.Callout title="Small preview" action={<A.Button size="sm" onClick={() => exportFile(it)}>Export</A.Button>}>{"APM can't show " + kind + " photos at full size yet. The file itself is complete."}</A.Callout>
    </div>
  );
}

function Failed({ it, kind, preview, onRetry }) {
  return (
    <A.EmptyState icon="triangle-alert" title={preview ? "APM can't show " + kind + " photos yet" : "This file didn't open"}
      action={<>{!preview && <A.Button size="sm" icon="refresh-cw" onClick={onRetry}>Try again</A.Button>}<A.Button size="sm" icon="download" onClick={() => exportFile(it)}>Export</A.Button></>}>
      {preview ? "The file is complete. Export it to open it in another app." : it.remote ? "APM couldn't get it from APM Cloud, or this format doesn't play here. Check your connection and try again." : "This format may not play here. Export it to open it in another app."}
    </A.EmptyState>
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
  return <A.LockGate title={"“" + it.name + "” has its own password"} description="Enter it to decrypt this file. APM can't recover it for you."
    mode="password" placeholder="File password" onSubmit={go} busy={busy} error={err} shakeKey={shake} footnote="Argon2id unwraps the file key on this device." />;
}
