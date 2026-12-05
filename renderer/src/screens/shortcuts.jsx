import { A } from "../lib/ds.js";
import { useStore, store } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import * as K from "../lib/keys.js";

// Words a search can use for each modifier, so "cmd k" or "shift c" finds rows.
const MOD_WORDS = { Mod: "cmd command ctrl control", Alt: "opt option alt", Shift: "shift" };

function rowKeys(c, keys) {
  if (c.chips) return { keys: K.chipsFor(c.chips), after: c.after };
  if (!c.range) return { keys: K.kbd(c.id, keys) };
  const first = K.kbdAt(c.id, 0, keys);
  const n = Array.isArray(c.range) ? c.range.length : c.range;
  return { keys: first, to: first ? [String(n)] : undefined };
}

// A one-character word ("l", "/", "1") matches keys only; longer words match
// names too. So "cmd l" finds Lock vault, not every row with an l in it.
function matchesSearch(c, keys, words) {
  const b = K.binding(c.id, keys) || "";
  const shown = rowKeys(c, keys).keys || [];
  const keyWords = shown.concat(b.split("+").flatMap((p) => (MOD_WORDS[p] || p).split(" "))).map((w) => w.toLowerCase());
  if (c.range) keyWords.push(...Array.from({ length: Array.isArray(c.range) ? c.range.length : c.range }, (_, i) => String(i + 1)));
  const text = [c.label, c.group, Array.isArray(c.range) ? c.range.join(" ") : "", keyWords.join(" "), shown.join("")].join(" ").toLowerCase();
  return words.every((w) => (w.length === 1 ? keyWords.includes(w) : text.includes(w)));
}

function ShortcutsDialog({ onClose }) {
  const keys = useStore((s) => s.prefs.keys) || {};
  const [q, setQ] = React.useState("");
  const [rec, setRec] = React.useState(null);
  const [preview, setPreview] = React.useState(null);
  const [note, setNote] = React.useState(null);
  const recRef = React.useRef(null);
  recRef.current = rec;
  const noteRef = React.useRef(null);
  noteRef.current = note;

  const stop = () => { setRec(null); setPreview(null); setNote(null); };
  const save = (id, combo, replaceId) => { store.savePrefs({ keys: K.assign(keys, id, combo, replaceId) }); stop(); };
  const start = (id) => { if (rec === id) { stop(); return; } setRec(id); setPreview(null); setNote(null); };

  React.useEffect(() => {
    if (!rec) return;
    const down = (e) => {
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
      if (e.key === "Tab" && plain) { stop(); return; }
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === "Escape" && plain) { stop(); return; }
      if ((e.key === "Backspace" || e.key === "Delete") && plain) { save(rec, null); return; }
      const r = K.check(rec, e, keys);
      if (r.pending) { setNote(null); setPreview(K.chips(K.modsOf(e).join("+"))); return; }
      // Keep the refused combo in the box until the next try.
      setPreview(K.chips(K.eventCombo(e)));
      if (r.error) { setNote({ tone: "danger", text: r.error }); return; }
      if (r.clash) { setNote({ tone: "warning", text: K.comboText(r.hit) + " is used by " + r.clash.label + ".", combo: r.combo, replace: r.clash.id }); return; }
      save(rec, r.combo);
    };
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Releasing modifiers updates the live preview, unless a refused combo is on show.
      if (K.eventCombo(e) || noteRef.current) return;
      const mods = K.modsOf(e);
      setPreview(mods.length ? K.chips(mods.join("+")) : null);
    };
    // A click anywhere but the row being recorded ends recording.
    const away = (e) => { if (!(e.target.closest && e.target.closest(".apm-shortcut.is-recording"))) stop(); };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("mousedown", away, true);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("mousedown", away, true); };
  }, [rec, keys]);

  const changed = Object.keys(keys).length;
  const resetAll = () => {
    const before = keys;
    store.savePrefs({ keys: {} });
    stop();
    ui.toast({ title: "Shortcuts reset to the defaults", icon: "rotate-ccw", action: { label: "Undo", onClick: () => store.savePrefs({ keys: before }) } });
  };

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = K.GROUPS.map((g) => ({ g, rows: K.COMMANDS.filter((c) => c.group === g && (!words.length || matchesSearch(c, keys, words))) })).filter((x) => x.rows.length);

  return (
    <A.Dialog open onClose={() => { if (!recRef.current) onClose(); }} size="md" icon="keyboard" title="Keyboard shortcuts" className="shortcuts-dialog" bodyClassName="shortcuts-body"
      description="Click a shortcut to change it. Changes stay on this computer."
      footerStart={<A.Button variant="ghost" icon="rotate-ccw" disabled={!changed} onClick={resetAll}>Reset all</A.Button>}
      footer={<A.Button variant="primary" onClick={onClose}>Done</A.Button>}>
      <A.SearchField placeholder="Search shortcuts" value={q} onChange={setQ} shortcut={null} data-autofocus />
      <div className="shortcuts-list">
        {!groups.length && <A.EmptyState icon="keyboard" title="No shortcuts match">Try a name like “lock”, or keys like “cmd k”.</A.EmptyState>}
        {groups.map(({ g, rows }) => (
          <section key={g} className="shortcuts-group" aria-label={g}>
            <A.Overline className="shortcuts-h">{g}</A.Overline>
            {rows.map((c) => {
              const on = rec === c.id;
              return (
                <A.ShortcutRow key={c.id} label={c.label} detail={Array.isArray(c.range) ? c.range.join(", ") : undefined} {...rowKeys(c, keys)}
                  editable={!c.fixed} recording={on} preview={on ? preview : undefined} changed={K.isChanged(c.id, keys)}
                  onRecord={() => start(c.id)} onReset={() => store.savePrefs({ keys: K.reset(keys, c.id) })}
                  message={on && note ? note.text : null} tone={on && note ? note.tone : undefined}
                  actions={on && note && note.replace ? <><A.Button size="sm" variant="ghost" onClick={stop}>Cancel</A.Button><A.Button size="sm" onClick={() => save(c.id, note.combo, note.replace)}>Replace</A.Button></> : null} />
              );
            })}
          </section>
        ))}
      </div>
    </A.Dialog>
  );
}

register("shortcuts", ShortcutsDialog);
