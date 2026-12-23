import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { store, useStore, A as act } from "../lib/store.js";
import { ui, useUi } from "../lib/ui.js";
import { Cli } from "../ui/kit.jsx";
import { ContextMenu } from "./vault.jsx";
import { WEB, SORTS, typeOf, pickedUrl, kindLabel, sortFiles, groupByDate } from "../lib/media.js";
import { addFiles } from "../lib/media-uploads.js";
import { openedFiles, fileActions, confirmDelete } from "./media-actions.jsx";
import { Viewer } from "./media-viewer.jsx";

// The Vault: any file. pm encrypts and stores the files
// (inside vault.dat, or as encrypted chunks in APM Cloud when signed in);
// this screen lays them out, picks files to add and opens them. Laid out
// like Google Photos and Immich: one toolbar, dated groups, pictures at
// their own shape in rows of equal height.

const api = window.apm;

const TABS = [
  { value: "all", label: "All" },
  { value: "photo", label: "Photos", icon: "image", empty: "No photos yet" },
  { value: "video", label: "Videos", icon: "video", empty: "No videos yet" },
  { value: "audio", label: "Audio", icon: "audio-lines", empty: "No audio yet" },
  { value: "file", label: "Files", icon: "file", empty: "No other files yet" }
];
const VIEWS = [{ value: "grid", label: "Grid", icon: "layout-grid" }, { value: "list", label: "List", icon: "list" }];
// Row heights in px. A handful of files is shown larger.
const FEW = 4;
const ROW = 184;
const ROW_FEW = 248;

function readonlyToast() { ui.toast({ title: "This session is read-only", tone: "neutral", icon: "eye" }); }

async function chooseFiles() {
  const paths = await api.dialog.open({ title: "Add to the Vault", multi: true });
  if (!paths || !paths.length) return;
  addFiles(paths.map((path) => { const name = path.split(/[\\/]/).pop(); return { path, name, type: typeOf(name), src: pickedUrl(path) }; }));
}

function addDropped(fileList) {
  const pathFor = api.files.pathFor;
  const files = Array.from(fileList).map((file) => ({ file, path: pathFor ? pathFor(file) : "" })).filter((x) => x.path);
  if (!files.length) { if (fileList.length) ui.toast({ title: "Use Add files here", description: "Dropping files works in the APM app.", tone: "neutral", icon: "upload" }); return; }
  addFiles(files.map(({ file, path }) => ({ path, file, name: file.name, mime: file.type || undefined, type: typeOf(file.name, file.type), src: URL.createObjectURL(file) })));
}

// Files dragged over the page: how many, or 0.
function useDrop(enabled) {
  const [over, setOver] = React.useState(0);
  const depth = React.useRef(0);
  const reset = () => { depth.current = 0; setOver(0); };
  const files = (e) => Array.from(e.dataTransfer.types || []).includes("Files");
  const on = {
    onDragEnter: (e) => { if (!files(e)) return; e.preventDefault(); depth.current++; setOver(Math.max(1, Array.from(e.dataTransfer.items || []).filter((x) => x.kind === "file").length)); },
    onDragOver: (e) => { if (!files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = enabled ? "copy" : "none"; },
    onDragLeave: () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(0); },
    onDrop: (e) => { e.preventDefault(); reset(); if (enabled) addDropped(e.dataTransfer.files); else readonlyToast(); }
  };
  return [over, on];
}

export function Media() {
  const m = useStore((s) => s.media);
  const prefs = useStore((s) => s.prefs);
  const status = useStore((s) => s.status) || {};
  const readonly = useStore((s) => !!(s.disk && s.disk.readonly) || s.session.readonly);
  const unlockedAt = useStore((s) => s.session.unlockedAt);
  const { dialog } = useUi();
  const [tab, setTab] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const [viewing, setViewing] = React.useState(null);
  const [ctx, setCtx] = React.useState(null);
  const [picked, setPicked] = React.useState(() => new Set());
  const anchor = React.useRef(null);
  const [over, drop] = useDrop(!readonly);
  openedFiles.since(unlockedAt);
  React.useEffect(() => { act.mediaList(); }, []);

  const sort = SORTS.some((s) => s.value === prefs.mediaSort) ? prefs.mediaSort : "newest";
  const view = prefs.mediaView === "list" ? "list" : "grid";
  const shown = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortFiles(m.items.filter((x) => (tab === "all" || x.type === tab) && (!q || (x.name + " " + x.fileName).toLowerCase().includes(q))), sort);
  }, [m.items, tab, query, sort]);
  const groups = React.useMemo(() => (view === "grid" && (sort === "newest" || sort === "oldest") ? groupByDate(shown) : null), [shown, sort, view]);

  // Only what is on screen can stay selected.
  const selected = shown.filter((x) => picked.has(x.id));
  const selecting = selected.length > 0;
  const pick = (ids, on) => setPicked((old) => { const next = new Set(old); ids.forEach((id) => { if (on) next.add(id); else next.delete(id); }); return next; });
  const clear = () => setPicked(new Set());
  // Shift takes everything from the last pick to this one.
  const select = (it, on, e) => {
    const from = e && e.shiftKey && anchor.current ? shown.findIndex((x) => x.id === anchor.current) : -1;
    const to = shown.findIndex((x) => x.id === it.id);
    if (from >= 0) pick(shown.slice(Math.min(from, to), Math.max(from, to) + 1).map((x) => x.id), true);
    else pick([it.id], on);
    anchor.current = it.id;
  };
  React.useEffect(() => {
    if (viewing || ctx || dialog) return;
    const key = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector(".apm-menu-pop")) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "a" && shown.length) { e.preventDefault(); pick(shown.map((x) => x.id), true); }
      else if (e.key === "Escape" && selecting) { e.preventDefault(); clear(); }
      else if ((e.key === "Backspace" || e.key === "Delete") && selecting && !readonly) { e.preventDefault(); confirmDelete(selected, clear); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (m.supported === false) return <Page><A.EmptyState icon="images" title="The Vault needs a newer pm">Update APM to keep files in your vault.</A.EmptyState></Page>;
  if (m.lock.mode !== "none" && !m.lock.open) return <Page><Gate mode={m.lock.mode} touchId={!!(status.touchId && status.touchId.configured && status.touchId.available)} /></Page>;

  const cloud = m.storage === "cloud";
  const empty = m.loaded && !m.items.length;
  const add = readonly ? null : chooseFiles;
  const tile = (it) => (
    <A.MediaTile key={it.id} view={view} type={it.type} name={it.name} thumb={it.thumb} ratio={it.ratio || undefined} locked={it.locked} duration={it.duration || undefined}
      kind={kindLabel(it)} size={it.size} added={it.addedAt ? U.date(it.addedAt) : ""}
      selected={picked.has(it.id)} selecting={selecting} onSelect={(on, e) => select(it, on, e)} onOpen={() => setViewing(it.id)}
      onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, it }); }}
      menu={<A.Menu align="end" width={200} label={"Actions for " + it.name} trigger={<A.IconButton icon="ellipsis" label={"More for " + it.name} tip={false} />} items={menuItems(it)} />} />
  );
  const menuItems = (it) => [{ label: "Open", icon: "maximize-2", onSelect: () => setViewing(it.id) }, { label: "Select", icon: "circle-check", onSelect: () => select(it, true) }, ...fileActions(it, readonly)];
  const label = TABS.find((t) => t.value === tab).label;
  const rowHeight = shown.length <= FEW ? ROW_FEW : ROW;

  return (
    <Page drop={drop} over={over && (readonly
      ? <A.DropOverlay icon="eye" title="This session is read-only" />
      : <A.DropOverlay title={"Drop to add " + (over === 1 ? "it" : over + " files")}>Encrypted on this device before anything is stored.</A.DropOverlay>)}>
      <A.PageHeader title="Vault" actions={<>
        {m.lock.mode !== "none" && <A.IconButton icon="lock" label="Lock the Vault" variant="secondary" size="md" onClick={() => act.mediaLockGate()} />}
        {!empty && <A.Button variant="primary" icon="plus" onClick={add} disabled={readonly}>Add files</A.Button>}
      </>}>
      </A.PageHeader>
      {m.error && !m.loaded ? <A.EmptyState icon="triangle-alert" title="Couldn't load your files" action={<A.Button size="sm" icon="refresh-cw" onClick={() => act.mediaList()}>Try again</A.Button>}>{m.error}</A.EmptyState>
        : !m.loaded ? <><div className="media-bar-wrap" /><A.MediaGrid loading label="Loading the Vault" /></>
        : empty ? <Empty cloud={cloud} onAdd={add} />
        : <>
          <div className="media-bar-wrap"><div className="media-bar drag">
            {selecting
              ? <A.SelectionBar className="nodrag" variant="bar" count={selected.length} detail={U.size(selected.reduce((n, x) => n + x.size, 0))} onClear={clear}
                  onSelectAll={selected.length < shown.length ? () => pick(shown.map((x) => x.id), true) : undefined}
                  actions={<>
                    <A.Button size="sm" icon="download" onClick={() => (selected.length === 1 ? fileActions(selected[0], true)[0].onSelect() : act.mediaExportMany(selected))}>Export</A.Button>
                    {!readonly && <A.Button size="sm" icon="trash-2" onClick={() => confirmDelete(selected, clear)}>Delete</A.Button>}
                  </>} />
              : <>
                <A.Tabs className="nodrag" label="Show" items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "all" ? m.items.length : m.items.filter((x) => x.type === t.value).length }))} value={tab} onChange={setTab} />
                <div className="media-tools nodrag">
                  <A.SearchField className="media-search" size="sm" placeholder="Find files" shortcut={null} value={query} onChange={setQuery} />
                  <A.Menu align="end" width={184} label="Sort" trigger={<A.IconButton icon="arrow-up-down" label={"Sort: " + SORTS.find((s) => s.value === sort).label} size="md" />} items={SORTS.map((s) => ({ label: s.label, checked: s.value === sort, onSelect: () => store.savePrefs({ mediaSort: s.value }) }))} />
                  <A.SegmentedControl iconOnly label="View" options={VIEWS} value={view} onChange={(v) => store.savePrefs({ mediaView: v })} />
                </div>
              </>}
          </div></div>
          {!shown.length ? <Nothing tab={tab} query={query} onAdd={add} onClear={() => setQuery("")} />
            : groups ? (
              <A.MediaGroups>
                {groups.map((g) => {
                  const ids = g.items.map((x) => x.id);
                  return (
                    <A.MediaGroup key={g.label} label={g.label} count={g.items.length} selecting={selecting} selected={ids.every((id) => picked.has(id))} onSelect={(on) => pick(ids, on)}>
                      <A.MediaGrid rowHeight={rowHeight} label={label + ", " + g.label}>{g.items.map(tile)}</A.MediaGrid>
                    </A.MediaGroup>
                  );
                })}
              </A.MediaGroups>
            ) : <A.MediaGrid view={view} rowHeight={rowHeight} label={label}>{shown.map(tile)}</A.MediaGrid>}
          <footer className="media-foot"><Cli cmd="pm vault" />{cloud && m.usage ? <span className={m.usage.used >= m.usage.quota * 0.9 ? "is-full" : undefined}>{U.size(m.usage.used)} of {U.size(m.usage.quota)} used</span>
            : add && !WEB && !U.mobile && <span>Drop files anywhere here to add them</span>}</footer>
        </>}
      {ctx && <ContextMenu x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} items={menuItems(ctx.it)} />}
      {viewing && <Viewer id={viewing} list={shown} readonly={readonly} onMove={setViewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function Page({ drop, over, children }) {
  return (
    <div className="media-pane" {...drop}>
      <div className="page media-page">
        <div className="page-bar drag" />
        <div className="page-inner">{children}</div>
      </div>
      {over || null}
    </div>
  );
}

function Empty({ cloud, onAdd }) {
  return (
    <A.EmptyState drop icons={["image", "file", "audio-lines"]} title={onAdd ? "Add your first file" : "No files in the Vault yet"}
      action={onAdd && <A.Button variant="primary" icon="plus" onClick={onAdd}>Add files</A.Button>}>
      {(WEB || !onAdd ? "" : "Drop files anywhere on this page, or choose them. ") + (cloud ? "Each one is encrypted on this device before it goes to APM Cloud." : "Each one is encrypted into this vault and stays on this device.")}
    </A.EmptyState>
  );
}

// The library has files, just none for this tab or search.
function Nothing({ tab, query, onAdd, onClear }) {
  const t = TABS.find((x) => x.value === tab);
  if (query.trim()) return <A.EmptyState icon="search" title={"No matches for “" + query.trim() + "”"} action={<A.Button size="sm" onClick={onClear}>Clear search</A.Button>}>{"Search looks at names and file names" + (tab === "all" ? "." : " under " + t.label + ".")}</A.EmptyState>;
  return <A.EmptyState icon={t.icon} title={t.empty} action={onAdd && <A.Button size="sm" icon="plus" onClick={onAdd}>Add files</A.Button>} />;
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
        description={mode === "password" ? "Enter the Vault password to see your files." : touchId ? U.os("Use Touch ID or your master password to see your files.") : "Enter your master password to see your files."}
        footnote="This lock hides the Vault in APM. It doesn't encrypt files again; a file's own password does." />
    </div>
  );
}
