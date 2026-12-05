import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { store, A as act } from "../lib/store.js";
import { copied } from "./fields.jsx";

const OPT_KEY = "apm-desktop-gen";
const readOpts = () => { try { return Object.assign({ mode: "random", length: 20, upper: true, lower: true, digits: true, symbols: true, avoidAmbiguous: false, words: 5, separator: "-", capitalize: true, number: true, pinLength: 6 }, JSON.parse(localStorage.getItem(OPT_KEY) || "{}")); } catch (e) { return { mode: "random", length: 20, upper: true, lower: true, digits: true, symbols: true, avoidAmbiguous: false, words: 5, separator: "-", capitalize: true, number: true, pinLength: 6 }; } };
const history = [];

export function GeneratorPanel({ onUse, compact, useLabel = "Use password" }) {
  const [o, setO] = React.useState(readOpts);
  const [value, setValue] = React.useState(() => U.generate(readOpts()));
  const set = (patch) => { const n = Object.assign({}, o, patch); setO(n); try { localStorage.setItem(OPT_KEY, JSON.stringify(n)); } catch (e) {} setValue(U.generate(n)); };
  const s = U.strength(value);
  const use = () => { history.unshift({ v: value, ts: Date.now() }); if (history.length > 8) history.length = 8; if (store.get().disk) act.audit("PASSWORD_GENERATED", o.mode === "random" ? o.length + " characters" : o.mode === "pin" ? o.pinLength + "-digit PIN" : o.words + "-word passphrase"); onUse && onUse(value); };
  return (
    <A.Generator value={value} options={o} onChange={set} onRegenerate={() => setValue(U.generate(o))} regenerateKbd="R" compact={compact}
      onCopy={(v) => copied("password", v, true, (store.get().disk || { settings: {} }).settings.clipboard)}
      strength={{ score: s.score, bits: s.bits, detail: U.crackPhrase(s.bits) }} onUse={onUse && use} useLabel={useLabel} />
  );
}

export function GeneratorPopover({ onUse, defaultOpen }) {
  const [open, setOpen] = React.useState(!!defaultOpen);
  const [pos, setPos] = React.useState(null);
  const btn = React.useRef(null);
  const pop = React.useRef(null);
  const place = () => { const r = btn.current.getBoundingClientRect(); const w = 340; const left = Math.min(window.innerWidth - w - 12, Math.max(12, r.right - w)); const below = window.innerHeight - r.bottom > 430; setPos({ left, top: below ? r.bottom + 8 : Math.max(12, r.top - 438), w }); };
  React.useEffect(() => {
    if (!open) return;
    place();
    const d = (e) => { if (pop.current && !pop.current.contains(e.target) && !btn.current.contains(e.target)) setOpen(false); };
    const k = (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } if (e.key.toLowerCase() === "r" && !e.metaKey && document.activeElement && document.activeElement.tagName !== "INPUT") { const b = pop.current && pop.current.querySelector("[aria-label='Generate another']"); b && b.click(); } };
    document.addEventListener("mousedown", d); window.addEventListener("keydown", k, true); window.addEventListener("resize", place);
    return () => { document.removeEventListener("mousedown", d); window.removeEventListener("keydown", k, true); window.removeEventListener("resize", place); };
  }, [open]);
  return (
    <>
      <A.Button ref={btn} size="sm" variant="ghost" icon="dices" onClick={() => setOpen(!open)} aria-expanded={open ? "true" : "false"}>Generate</A.Button>
      {open && pos && ReactDOM.createPortal(
        <div ref={pop} className="popover" style={{ left: pos.left, top: pos.top, width: pos.w }} role="dialog" aria-label="Password generator">
          <GeneratorPanel compact onUse={(v) => { onUse(v); setOpen(false); }} />
        </div>, document.body)}
    </>
  );
}

export function GeneratorDialog({ onClose }) {
  const [, force] = React.useReducer((x) => x + 1, 0);
  return (
    <A.Dialog open onClose={onClose} title="Password generator" description="Generated locally with the system's secure random source. Nothing is saved until you use it." size="md" icon="dices"
      footerStart={<span>The CLI's <A.Code>pm gen</A.Code> covers length only. Passphrases and PINs are app only.</span>}>
      <GeneratorPanel onUse={(v) => { copied("password", v, true, (store.get().disk || { settings: {} }).settings.clipboard); force(); }} useLabel="Copy and keep" />
      {history.length > 0 && (
        <div className="gen-history">
          <A.Overline className="gen-history-h">This session</A.Overline>
          {history.map((h, i) => <div key={i} className="gen-history-row"><A.Colorized value={h.v} className="mono" /><span>{U.ago(h.ts)}</span><A.IconButton icon="copy" size="xs" label="Copy" onClick={() => copied("password", h.v, true)} /></div>)}
        </div>
      )}
    </A.Dialog>
  );
}
