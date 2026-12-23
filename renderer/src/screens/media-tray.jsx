import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore } from "../lib/store.js";
import { retryUploads, dropWaiting, clearUploads } from "../lib/media-uploads.js";

// The files going into the Vault, over every screen until they are in.

const DONE_FOR = 4000;
// What needs you, then what is moving, then what is done.
const ORDER = ["failed", "active", "waiting", "done"];

function detailOf(u, p) {
  if (u.state === "waiting") return "Waiting";
  if (u.state === "done") return "Added";
  if (u.state === "failed") return u.code === "quota_exceeded" ? "Not enough storage" : u.code === "offline" ? "You're offline" : u.error;
  if (!p) return "Preparing";
  return (p.phase === "uploading" ? "Uploading" : "Encrypting") + (p.total > 1 ? " " + Math.round((p.done / p.total) * 100) + "%" : "");
}

export function MediaTray() {
  const uploads = useStore((s) => s.media.uploads);
  const p = useStore((s) => s.media.progress);
  const progressById = useStore((s) => s.media.progressById) || {};
  const quota = useStore((s) => s.media.usage && s.media.usage.quota);
  const [open, setOpen] = React.useState(true);
  const count = (state) => uploads.filter((u) => u.state === state).length;
  const done = count("done");
  const failed = count("failed");
  const waiting = count("waiting");
  const active = uploads.filter((u) => u.state === "active");
  const total = uploads.length;
  const busy = done + failed < total;
  // A batch that went in whole leaves by itself.
  React.useEffect(() => {
    if (!total || busy || failed) return;
    const t = setTimeout(clearUploads, DONE_FOR);
    return () => clearTimeout(t);
  }, [total, busy, failed]);
  if (!total) return null;
  const progressFor = (u) => progressById[u.id] || (active.length === 1 && u.state === "active" ? p : null);
  const activePart = active.reduce((sum, u) => {
    const jp = progressFor(u);
    return sum + (jp && jp.total ? jp.done / jp.total : 0);
  }, 0);
  const code = (uploads.find((u) => u.state === "failed") || {}).code;
  const title = busy ? "Adding " + (total === 1 ? uploads[0].name : Math.min(total, done + failed + 1) + " of " + total + " files")
    : failed ? (failed === total ? (total === 1 ? uploads[0].name + " wasn't added" : "No files were added") : U.n(failed, "file") + (failed === 1 ? " wasn't added" : " weren't added"))
    : total === 1 ? "Added " + uploads[0].name : "Added " + total + " files";
  const detail = busy ? null
    : code === "quota_exceeded" ? "APM Cloud storage is full" + (quota ? " (" + U.size(quota) + ")" : "") + ". Delete files to make room."
    : code === "offline" ? "APM can't reach APM Cloud. Try again when you're back online."
    : failed && done ? U.n(done, "file") + " added." : null;
  const items = uploads.slice().sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)).map((u) => {
    const jp = progressFor(u);
    const jPart = jp && jp.total > 1 ? jp.done / jp.total : null;
    return {
      id: u.id, name: u.name, type: u.type, thumb: u.thumb, state: u.state, detail: detailOf(u, jp), progress: jPart,
      action: u.state === "waiting" ? <A.IconButton icon="x" label={"Don't add " + u.name} size="xs" tip={false} onClick={() => dropWaiting(u.id)} />
        : u.state === "failed" ? <A.Button size="sm" variant="ghost" onClick={() => retryUploads([u.id])}>Retry</A.Button> : null
    };
  });
  return (
    <A.TransferTray className="media-tray" title={title} detail={detail} progress={busy ? (done + failed + activePart) / total : null} items={items}
      actions={waiting > 1 ? <A.Button size="sm" variant="ghost" title="Keep what's in and leave out the rest" onClick={() => dropWaiting()}>Stop</A.Button> : failed > 1 && !busy ? <A.Button size="sm" variant="ghost" onClick={() => retryUploads()}>Retry all</A.Button> : null}
      open={open} onToggle={() => setOpen(!open)} onClose={busy ? undefined : clearUploads} />
  );
}
