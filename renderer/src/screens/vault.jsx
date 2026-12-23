import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act, store } from "../lib/store.js";
import { getType, titleOf, subOf, TYPES } from "../lib/types.js";
import { ui, useUi, usePhone } from "../lib/ui.js";
import { Detail, itemMenu, SpaceChip } from "./detail.jsx";
import { iconFor, useIcons } from "../lib/icons.js";
import { useWt } from "../lib/watchtower.js";
import * as K from "../lib/keys.js";

const SORTS = [{ value: "recent", label: "Last used", icon: "clock" }, { value: "name", label: "Name", icon: "arrow-down-a-z" }, { value: "added", label: "Date added", icon: "calendar" }, { value: "type", label: "Type", icon: "tag" }];

export function filterLabel(filter, disk) {
  if (filter === "all") return "All items";
  if (filter === "fav") return "Favorites";
  if (filter === "trash") return "Trash";
  if (filter.startsWith("type:")) return getType(filter.slice(5)).plural;
  return "All items";
}

export function visibleItems(disk, prefs, filter, query) {
  const space = prefs.space ?? "all";
  let list = filter === "trash" ? disk.trash : disk.items;
  if (space !== "all") list = list.filter((i) => (i.space || "") === space);
  if (filter === "fav") list = list.filter((i) => i.fav);
  if (filter.startsWith("type:")) { const ty = filter.slice(5); list = list.filter((i) => i.type === ty); }
  const q = String(query || "").trim().toLowerCase();
  if (q) {
    const rank = (i) => { const n = titleOf(i).toLowerCase(); const hay = (n + " " + subOf(i) + " " + getType(i.type).label + " " + (i.f.website || "") + " " + (Array.isArray(i.f.urls) ? i.f.urls.join(" ") : "") + " " + (i.f.service || "") + " " + (i.space || "")).toLowerCase(); if (n === q) return 4; if (n.startsWith(q)) return 3; if (hay.includes(q)) return 2; let j = 0; for (const c of n) { if (c === q[j]) j++; if (j === q.length) return 1; } return 0; };
    list = list.map((i) => ({ i, r: rank(i) })).filter((x) => x.r > 0).sort((a, b) => b.r - a.r).map((x) => x.i);
    return list;
  }
  const sort = prefs.sort || "recent";
  const by = { recent: (a, b) => (b.used || 0) - (a.used || 0), name: (a, b) => titleOf(a).localeCompare(titleOf(b)), added: (a, b) => b.created - a.created, type: (a, b) => getType(a.type).label.localeCompare(getType(b.type).label) || titleOf(a).localeCompare(titleOf(b)) };
  if (filter === "trash") return list.slice().sort((a, b) => b.deletedAt - a.deletedAt);
  return list.slice().sort(by[sort] || by.recent);
}

function groupsOf(list, prefs, query, filter) {
  if (query) return [{ label: "Best matches", rows: list }];
  if (filter === "trash") return [{ label: "Deleted items", rows: list }];
  const sort = prefs.sort || "recent";
  const out = []; const idx = {};
  const key = (i) => sort === "name" ? (titleOf(i)[0] || "#").toUpperCase().replace(/[^A-Z]/, "#") : sort === "type" ? getType(i.type).plural : U.group(sort === "added" ? i.created : i.used);
  list.forEach((i) => { const k = key(i); if (idx[k] == null) { idx[k] = out.length; out.push({ label: k, rows: [] }); } out[idx[k]].rows.push(i); });
  return out;
}

export function Vault() {
  useIcons();
  const disk = useStore((s) => s.disk);
  const prefs = useStore((s) => s.prefs);
  const session = useStore((s) => s.session);
  const u = useUi();
  const filter = u.route.filter || "all";
  const list = visibleItems(disk, prefs, filter, u.query);
  const groups = groupsOf(list, prefs, u.query, filter);
  const flat = groups.flatMap((g) => g.rows);
  const src = filter === "trash" ? disk.trash : disk.items;
  const phone = usePhone();
  const current = src.find((i) => i.id === u.selected);
  // Each list opens with an item showing: the last one viewed, else the first.
  const openedFor = React.useRef(null);
  React.useEffect(() => {
    if (phone || !flat.length || openedFor.current === filter) return;
    openedFor.current = filter;
    if (!current) ui.select((flat.find((x) => x.id === prefs.lastItem) || flat[0]).id);
  }, [filter, flat.length, phone]);
  React.useEffect(() => { if (current && filter !== "trash" && current.id !== prefs.lastItem) store.savePrefs({ lastItem: current.id }); }, [current && current.id]);
  // When the open item leaves the list (moved to Trash, deleted), open the one that took its place.
  const shown = React.useRef(null);
  React.useEffect(() => {
    const was = shown.current;
    if (current) { shown.current = { id: current.id, filter, at: flat.findIndex((x) => x.id === current.id) }; return; }
    shown.current = null;
    if (phone || !was || was.id !== u.selected || was.filter !== filter || was.at < 0 || !flat.length) return;
    ui.select(flat[Math.min(was.at, flat.length - 1)].id);
  }, [current && current.id, flat.length, filter]);
  const searchRef = React.useRef(null);
  const [ctx, setCtx] = React.useState(null);
  const anchor = React.useRef(null);
  const hover = React.useRef(null);
  const w = useWt();
  // Worst open finding per item, for the list's warning triangle.
  const alerts = React.useMemo(() => {
    const m = {};
    if (w.report) w.report.findings.forEach((f) => { if (!f.itemId || f.dismissed) return; if (f.severity === "critical") m[f.itemId] = "danger"; else if (!m[f.itemId] && (f.severity === "high" || f.severity === "medium")) m[f.itemId] = "warning"; });
    return m;
  }, [w.report]);

  React.useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target !== searchRef.current;
      if (u.dialog || u.cmd || u.editing) return;
      const keys = prefs.keys;
      if (K.matches(e, "find", keys)) { e.preventDefault(); searchRef.current && searchRef.current.focus(); return; }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp" || (mod && (e.key === "ArrowDown" || e.key === "ArrowUp"))) && !typing) {
        e.preventDefault();
        const i = flat.findIndex((x) => current && x.id === current.id);
        const n = flat[U.clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, flat.length - 1)];
        hover.current = null;
        if (n) { if (u.quick && !e.shiftKey) ui.quick(n.id); if (e.shiftKey) { const m = new Set(u.multi.length ? u.multi : current ? [current.id] : []); m.add(n.id); ui.setMulti(Array.from(m)); } else ui.setMulti([]); ui.select(n.id); const el = document.querySelector('[data-row="' + n.id + '"]'); el && el.scrollIntoView({ block: "nearest" }); }
        return;
      }
      if (typing) return;
      if (e.key === " " && !mod && filter !== "trash") { const h = hover.current && flat.find((x) => x.id === hover.current); const q = u.quick ? null : (h || current); if (u.quick || q) { e.preventDefault(); ui.quick(q ? q.id : null); } return; }
      if (!current) return;
      if (e.key === "Enter" && !mod && e.target === searchRef.current && current) { e.preventDefault(); const b = document.querySelector(".detail .apm-sf-value"); b && b.focus(); return; }
      if (K.matches(e, "delete", keys)) { e.preventDefault(); ui.open("delete", { ids: u.multi.length > 1 ? u.multi : [current.id], trash: filter === "trash" }); return; }
      if (K.matches(e, "edit", keys) && filter !== "trash") { e.preventDefault(); if (!session.readonly) ui.edit(current.id); return; }
      if (K.matches(e, "select-all", keys) && !typing) { e.preventDefault(); ui.setMulti(flat.map((x) => x.id)); return; }
      if (e.key === "Escape" && u.multi.length) { ui.setMulti([]); return; }
      if (e.key === "Escape" && !phone && !u.quick && !e.defaultPrevented && e.target !== searchRef.current) { ui.select(null); return; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const click = (e, it) => {
    if (e.metaKey || e.ctrlKey) { const m = new Set(u.multi.length ? u.multi : current ? [current.id] : []); m.has(it.id) ? m.delete(it.id) : m.add(it.id); ui.setMulti(Array.from(m)); ui.select(it.id); return; }
    if (e.shiftKey && current) { const a = flat.findIndex((x) => x.id === current.id); const b = flat.findIndex((x) => x.id === it.id); const [lo, hi] = a < b ? [a, b] : [b, a]; ui.setMulti(flat.slice(lo, hi + 1).map((x) => x.id)); return; }
    if (u.multi.length > 1) { const m = u.multi.includes(it.id) ? u.multi.filter((x) => x !== it.id) : u.multi.concat(it.id); ui.setMulti(m.length > 1 ? m : []); ui.select(m.includes(it.id) ? it.id : m[m.length - 1]); return; }
    ui.setMulti([]); ui.select(it.id);
  };

  const sortMenu = SORTS.map((s) => ({ label: s.label, icon: s.icon, checked: (prefs.sort || "recent") === s.value, onSelect: () => store.savePrefs({ sort: s.value }) }));
  const ro = session.readonly;
  const multi = u.multi.length > 1 ? u.multi : [];

  if (phone && current) return filter === "trash" ? <TrashDetail it={current} /> : <Detail item={current} />;

  return (
    <>
      <section className="list" aria-label="Items">
        <A.ListHeader className="list-head drag" title={multi.length ? multi.length + " selected" : filterLabel(filter, disk)} count={multi.length ? null : list.length}
          leading={phone && <A.IconButton icon="panel-left" label="Library" className="phone-menu" onClick={() => ui.drawer(true)} />}
          search={<A.SearchField ref={searchRef} value={u.query} onChange={(v) => { ui.query(v); }} placeholder={"Search " + (filter === "all" ? "" : filterLabel(filter, disk).toLowerCase() + ", ") + U.n(list.length, "item")} shortcut={phone ? null : K.kbd("find", prefs.keys)} />}
          actions={multi.length ? <>
              <A.Button size="sm" variant="ghost" onClick={() => ui.setMulti(flat.map((x) => x.id))} disabled={multi.length === flat.length}>Select all</A.Button>
              <A.Button size="sm" variant="ghost" onClick={() => ui.setMulti([])}>Clear</A.Button>
            </> : filter === "trash" ? (
              <A.Button size="sm" variant="ghost" icon="trash-2" disabled={!disk.trash.length} onClick={() => ui.open("confirm", { title: "Empty Trash?", description: disk.trash.length + " item" + (disk.trash.length === 1 ? "" : "s") + " will be deleted permanently. History still holds older vault snapshots until you prune them.", icon: "trash-2", tone: "danger", confirm: "Empty Trash", onConfirm: async () => { const n = await act.emptyTrash(); if (n) ui.toast({ title: "Deleted " + n + " item" + (n === 1 ? "" : "s") + " permanently" }); } })}>Empty</A.Button>
            ) : <>
              <A.Menu align="end" width={200} items={[{ section: "Sort by" }].concat(sortMenu)} trigger={<A.IconButton icon="arrow-up-down" label={"Sort: " + SORTS.find((s) => s.value === (prefs.sort || "recent")).label} tip={false} />} />
              <A.Button variant="primary" size="sm" icon="plus" onClick={() => ui.open("new", { type: filter.startsWith("type:") ? filter.slice(5) : null })} disabled={ro}>New</A.Button>
            </>} />
        <div className="list-scroll" role="listbox" aria-label={filterLabel(filter, disk)} aria-multiselectable="true">
          {groups.length === 0 && (
            u.query ? <A.EmptyState icon="search" title={"No matches for “" + u.query + "”"} action={<A.Button size="sm" onClick={() => ui.query("")}>Clear search</A.Button>}>Search looks at names, usernames, websites, types and spaces.</A.EmptyState>
            : filter === "fav" ? <A.EmptyState icon="star" title="No favorites yet">Star an item to pin it here and to the top of the command menu.</A.EmptyState>
            : filter === "trash" ? <A.EmptyState icon="trash-2" title="Trash is empty">Deleted items wait here until you empty it.</A.EmptyState>
            : <A.EmptyState icon={filter.startsWith("type:") ? getType(filter.slice(5)).icon : "layers"} title={filter === "all" ? (prefs.space !== "all" ? "Nothing in " + (prefs.space || "Default") + " yet" : "Your vault is empty") : "No " + filterLabel(filter, disk).toLowerCase() + (prefs.space !== "all" ? " in " + (prefs.space || "Default") : "")} action={!ro && <A.Button size="sm" variant="primary" icon="plus" onClick={() => ui.open("new", { type: filter.startsWith("type:") ? filter.slice(5) : null })}>New {filter.startsWith("type:") ? getType(filter.slice(5)).label.toLowerCase() : "item"}</A.Button>}>{filter.startsWith("type:") ? getType(filter.slice(5)).blurb : "Everything you save shows up here."}</A.EmptyState>
          )}
          {groups.map((g) => (
            <React.Fragment key={g.label}>
              <A.ListGroup label={g.label} count={g.rows.length}>
                {g.rows.map((it) => {
                  const sel = multi.includes(it.id);
                  const act2 = current && current.id === it.id && !multi.length;
                  return (
                    <A.ItemRow key={it.id} data-row={it.id} title={titleOf(it)} subtitle={filter === "trash" ? "Deleted " + U.agoLong(it.deletedAt) : subOf(it)} mono={["ssh_key", "ssh_config", "apikey", "cloud", "k8s"].includes(it.type)} time={U.ago(filter === "trash" ? it.deletedAt : it.used)} favorite={it.fav} alert={alerts[it.id] || null} active={act2} selected={sel} checked={multi.length ? sel : undefined} icon={it.type === "password" ? undefined : getType(it.type).icon} src={iconFor(it)} onClick={(e) => click(e, it)}
                      onMouseEnter={() => { hover.current = it.id; }} onMouseMove={() => { hover.current = it.id; }} onMouseLeave={() => { if (hover.current === it.id) hover.current = null; }}
                      onClickCapture={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) { e.stopPropagation(); e.preventDefault(); click(e, it); } }}
                      onContextMenu={(e) => { e.preventDefault(); if (!sel) { ui.setMulti([]); ui.select(it.id); } setCtx({ x: e.clientX, y: e.clientY, it }); }}
                      onDoubleClick={() => filter !== "trash" && !ro && ui.edit(it.id)} />
                  );
                })}
              </A.ListGroup>
            </React.Fragment>
          ))}
        </div>
        {ctx && <ContextMenu x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} items={filter === "trash" ? [{ label: "Restore", icon: "rotate-ccw", onSelect: async () => { const b = await act.restoreItems([ctx.it.id]); if (b.length) ui.toast({ title: "Restored " + titleOf(ctx.it) }); } }, { separator: true }, { label: "Delete permanently", icon: "trash-2", danger: true, onSelect: () => ui.open("delete", { ids: [ctx.it.id], trash: true }) }] : multi.length > 1 ? bulkMenu(multi) : itemMenu(ctx.it, disk)} />}
      </section>
      {phone ? null : multi.length > 1 ? <Bulk ids={multi} disk={disk} /> : current ? (filter === "trash" ? <TrashDetail it={current} /> : <Detail item={current} />) : <div className="pane-blank drag" />}
    </>
  );
}

function bulkMenu(ids) {
  return [
    { label: "Add to favorites", icon: "star", onSelect: async () => { const r = await act.favItems(ids, true); if (r.ok) ui.toast({ title: "Starred " + ids.length + " items" }); } },
    { label: "Move to space…", icon: "folder", onSelect: () => ui.open("move", { ids }) },
    { label: "Export selected…", icon: "file-down", onSelect: () => ui.open("export", { ids }) },
    { separator: true },
    { label: "Delete " + ids.length + " items", icon: "trash-2", danger: true, onSelect: () => ui.open("delete", { ids }) }
  ];
}

export function ContextMenu({ x, y, items, onClose }) {
  const ref = React.useRef(null);
  const [pos, setPos] = React.useState({ left: x, top: y });
  React.useLayoutEffect(() => { const el = ref.current; if (!el) return; const r = el.getBoundingClientRect(); setPos({ left: Math.min(x, window.innerWidth - r.width - 8), top: Math.min(y, window.innerHeight - r.height - 8) }); }, []);
  React.useEffect(() => { const d = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; const k = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; setTimeout(() => document.addEventListener("mousedown", d), 0); window.addEventListener("keydown", k, true); return () => { document.removeEventListener("mousedown", d); window.removeEventListener("keydown", k, true); }; }, []);
  return ReactDOM.createPortal(<div ref={ref} className="ctxmenu" style={pos}><A.MenuList items={items} autoFocus onSelect={onClose} label="Item actions" /></div>, document.body);
}

function Bulk({ ids, disk }) {
  useIcons();
  const items = disk.items.filter((i) => ids.includes(i.id));
  const types = {}; items.forEach((i) => { types[i.type] = (types[i.type] || 0) + 1; });
  return (
    <section className="detail">
      <A.PaneBar className="detail-bar drag" />
      <div className="bulk">
        <div className="bulk-stack" aria-hidden="true">{items.slice(0, 4).map((i, k) => <span key={i.id} style={{ transform: "translate(" + k * 10 + "px," + k * -6 + "px) rotate(" + (k * 3 - 4) + "deg)", zIndex: 4 - k }}><A.ItemIcon name={titleOf(i)} size="lg" icon={i.type === "password" ? undefined : getType(i.type).icon} src={iconFor(i)} /></span>)}</div>
        <h2 className="title-2">{ids.length} items selected</h2>
        <p className="muted">{Object.entries(types).map(([t, n]) => n + " " + (n === 1 ? getType(t).label.toLowerCase() : getType(t).plural.toLowerCase())).join(", ")}</p>
        <div className="bulk-actions">
          <A.Button icon="star" onClick={async () => { const r = await act.favItems(ids, true); if (r.ok) ui.toast({ title: "Starred " + ids.length + " items" }); }}>Favorite</A.Button>
          <A.Button icon="folder" onClick={() => ui.open("move", { ids })}>Move</A.Button>
          <A.Button icon="file-down" onClick={() => ui.open("export", { ids })}>Export</A.Button>
          <A.Button variant="danger" icon="trash-2" onClick={() => ui.open("delete", { ids })}>Delete</A.Button>
        </div>
        <p className="help">Click to add or remove items, <A.Kbd keys={["⇧"]} /> for a range. <A.Kbd keys={["Esc"]} /> clears.</p>
      </div>
    </section>
  );
}

function TrashDetail({ it }) {
  useIcons();
  const disk = useStore((s) => s.disk);
  const t = getType(it.type);
  return (
    <section className="detail">
      <A.PaneBar className="detail-bar drag">
        <A.IconButton icon="arrow-left" label="Back" className="phone-back" onClick={() => ui.select(null)} />
        <A.Breadcrumbs className="crumbs nodrag" items={[{ icon: "trash-2", label: "Trash" }]} current={titleOf(it)} />
        <div className="detail-actions trash-actions nodrag">
          <A.Button size="sm" variant="secondary" icon="rotate-ccw" onClick={async () => { const b = await act.restoreItems([it.id]); if (b.length) ui.toast({ title: "Restored " + titleOf(it) }); }}>Restore</A.Button>
          <A.Button size="sm" variant="secondary" className="is-destructive" icon="trash-2" onClick={() => ui.open("delete", { ids: [it.id], trash: true })}>Delete</A.Button>
        </div>
      </A.PaneBar>
      <div className="detail-scroll"><div className="detail-body">
        <A.ItemHero icon={<A.ItemIcon name={titleOf(it)} size="lg" icon={it.type === "password" ? undefined : t.icon} src={iconFor(it)} />} title={titleOf(it)} badges={<><A.Badge icon={t.icon}>{t.label}</A.Badge><SpaceChip name={it.space} disk={disk} /><A.Badge tone="danger" icon="trash-2">Deleted {U.agoLong(it.deletedAt)}</A.Badge></>} />
        <A.Callout tone="neutral" title="This item is in Trash">It is kept inside the encrypted vault until you empty Trash. pm does not show it. Restore puts it back where it was.</A.Callout>
      </div></div>
    </section>
  );
}

export function TypeNav({ filter, disk, space, onPick, collapsed, onToggle }) {
  const within = (i) => space === "all" || (i.space || "") === space;
  const counts = {}; disk.items.filter(within).forEach((i) => { counts[i.type] = (counts[i.type] || 0) + 1; });
  const present = TYPES.filter((t) => counts[t.id]);
  const all = TYPES.filter((t) => !t.retired || counts[t.id]);
  const shown = collapsed ? present.slice(0, 9) : all;
  return (
    <>
      <A.Overline className="side-label">Types</A.Overline>
      <nav className="side-group" aria-label="Types">
        {shown.map((t) => <A.NavItem key={t.id} icon={t.icon} label={t.plural} count={counts[t.id] || 0} active={filter === "type:" + t.id} onClick={() => onPick("type:" + t.id)} className={!counts[t.id] ? "is-empty" : undefined} />)}
        <A.NavItem icon={collapsed ? "chevron-down" : "chevron-up"} label={collapsed ? (all.length - shown.length) + " more types" : "Show fewer"} className="side-more" onClick={onToggle} />
      </nav>
    </>
  );
}
