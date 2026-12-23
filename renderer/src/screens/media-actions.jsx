import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";

// What you can do to Vault files, and the dialogs those actions open. The
// tile's menu, the right-click menu, the viewer and the selection all come
// here.

// Files opened with their own password since the last unlock. pm keeps the
// key until the vault locks, so this resets with each unlock.
const opened = new Set();
let openedFor = 0;
export const openedFiles = {
  has: (id) => opened.has(id),
  add: (id) => opened.add(id),
  since: (unlockedAt) => { if (openedFor !== unlockedAt) { opened.clear(); openedFor = unlockedAt; } }
};

export async function exportFile(it) {
  const r = await act.mediaExport(it);
  if (r.ok || r.cancelled) return;
  ui.toast(r.code === "file_locked"
    ? { title: "Open “" + it.name + "” first", description: "It has its own password. Enter it once, then export.", tone: "neutral", icon: "lock-keyhole" }
    : { title: "Couldn't export " + it.name, description: r.error, tone: "danger", icon: "triangle-alert" });
}

export function fileActions(it, readonly) {
  if (readonly) return [{ label: "Export", icon: "download", onSelect: () => exportFile(it) }];
  const password = (mode) => () => ui.open("media-password", { item: it, mode });
  return [
    { label: "Export", icon: "download", onSelect: () => exportFile(it) },
    { label: "Rename", icon: "pencil", onSelect: () => ui.open("media-rename", { item: it }) },
    ...(it.locked
      ? [{ label: "Change password", icon: "key-round", onSelect: password("change") }, { label: "Remove password", icon: "lock-open", onSelect: password("remove") }]
      : [{ label: "Set password", icon: "key-round", onSelect: password("set") }]),
    { separator: true },
    { label: "Delete", icon: "trash-2", danger: true, onSelect: () => confirmDelete([it]) }
  ];
}

export function confirmDelete(items, after) {
  const one = items.length === 1;
  const what = one ? "“" + items[0].name + "”" : items.length + " files";
  const remote = items.some((x) => x.remote);
  ui.open("confirm", {
    title: "Delete " + what + "?", icon: "trash-2", tone: "danger", confirm: one ? "Delete file" : "Delete " + items.length + " files",
    description: (one ? "It's" : "They're") + " removed from this vault" + (remote ? " and from APM Cloud on all your devices." : ".") + " History can't bring " + (one ? "it" : "them") + " back.",
    onConfirm: async () => {
      let failed = null;
      let done = 0;
      for (const it of items) {
        const r = await act.mediaDelete(it.id);
        if (r.ok) done++; else failed = failed || r;
      }
      if (done && after) after();
      const left = items.length - done;
      ui.toast(failed
        ? { title: one ? "Couldn't delete " + items[0].name : U.n(left, "file") + (left === 1 ? " wasn't deleted" : " weren't deleted"), description: failed.error, tone: "danger", icon: "triangle-alert" }
        : { title: one ? "Deleted " + items[0].name : "Deleted " + done + " files", tone: "neutral", icon: "trash-2" });
    }
  });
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
  // pm makes a new thumbnail for photos only.
  const description = remove ? "“" + item.name + "” will open with the rest of the Vault again" + (item.type === "photo" ? ", and gets its thumbnail back." : ".") : "“" + item.name + "” is encrypted again with a key only this password opens. APM can't recover it if you forget it, and the file has no thumbnail while it has a password.";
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
