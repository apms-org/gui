import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act, syncView, parseLink, pendingRequests } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { useNow } from "../settings/common.jsx";
import { PairTimer } from "./pair.jsx";
import { AuthFrame, OtpInput, tildify } from "./auth.jsx";

// APM Sync surfaces that live outside the Settings page: the steps a pending
// device takes, Link a device, the approval prompt, the new-password prompt,
// the Welcome sign-in and the sidebar line. See server/api/PROTOCOL.md.

const cx = U.cx;
export const deviceTitle = (d) => (d.name || "A device") + (A.platformInfo(d.platform).label ? " (" + A.platformInfo(d.platform).label + ")" : "");
const since = (ts, now) => { const a = U.ago(ts, now); return a === "now" ? "just now" : /^\d/.test(a) ? a + " ago" : a; };
// Codes read in groups of 4: K7PM 2QX9.
export const groupCode = (c) => { const s = String(c || ""); return /^[A-Za-z0-9]{7,}$/.test(s) ? s.replace(/(.{4})(?=.)/g, "$1 ") : s; };

// The three ways a pending device gets approved.
export function PendingFlow({ status, autoLink, onCancel, cancelLabel }) {
  const me = (status && status.device) || {};
  const email = (status && status.email) || "";
  const [mode, setMode] = React.useState(autoLink ? "link" : "device");
  if (mode === "link") return <LinkCodeStep initial={autoLink || ""} onBack={() => setMode("device")} />;
  if (mode === "email") return <EmailCodeStep email={email} onBack={() => setMode("device")} />;
  const tiles = [
    <A.ChoiceTile key="link" variant="list" arrow icon="qr-code" title="Use a link code" description="Paste the code from Link a device on your other device." onClick={() => setMode("link")} />,
    <A.ChoiceTile key="email" variant="list" arrow icon="mail" title="Email me a code" description={"Get a 6-digit code at " + (email || "your account's email") + "."} onClick={() => setMode("email")} />
  ];
  return (
    <div className="sync-flow">
      <div className="sync-flow-head">
        <h3 className="sync-flow-title">Approve on another device</h3>
        <p className="sync-flow-sub">Open APM on a device that already syncs. It asks you to approve this one. Check that it shows these 4 words.</p>
      </div>
      {me.words && me.words.length ? <A.ApprovalWords words={me.words} size="lg" /> : null}
      <A.Status tone="accent" pulse>Waiting for approval</A.Status>
      <div className="sync-flow-other">
        <div className="sync-flow-label">Other ways</div>
        {tiles}
      </div>
      {onCancel && <div className="sync-flow-foot is-split"><A.Button onClick={onCancel}>{cancelLabel || "Cancel"}</A.Button></div>}
    </div>
  );
}

function LinkCodeStep({ initial, onBack }) {
  const [text, setText] = React.useState(initial);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const go = async (v) => {
    const t = String(v != null ? v : text).trim();
    if (!t || busy) return;
    setBusy(true); setErr(null);
    const r = await act.linkRedeem(t);
    setBusy(false);
    if (!r.ok) setErr(r.error);
  };
  React.useEffect(() => { if (initial) go(initial); }, []);
  return (
    <div className="sync-flow">
      <div className="sync-flow-head">
        <h3 className="sync-flow-title">Use a link code</h3>
        <p className="sync-flow-sub">On a device that already syncs, open Settings, Account and sync, and choose Link a device. Paste or type the code it shows.</p>
      </div>
      <A.Input label="Link code" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} placeholder="K7PM 2QX9" autoFocus autoComplete="off" spellCheck={false} className="sync-code-input" invalid={!!err} />
      {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      <div className="sync-flow-foot">
        <A.Button icon="arrow-left" onClick={onBack} disabled={busy}>Back</A.Button>
        <A.Button variant="primary" loading={busy} disabled={!text.trim()} onClick={() => go()}>Link this device</A.Button>
      </div>
    </div>
  );
}

function EmailCodeStep({ email, onBack }) {
  const [code, setCode] = React.useState("");
  const [sent, setSent] = React.useState(null);
  const [busy, setBusy] = React.useState(null);
  const [err, setErr] = React.useState(null);
  const [until, setUntil] = React.useState(0);
  const now = useNow(1000);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const send = async () => {
    setBusy("send"); setErr(null);
    const r = await act.emailCode();
    setBusy(null);
    if (r.ok) { setSent(Date.now()); setUntil(Date.now() + 30000); }
    else { setErr(r.error); if (r.retryAfter) setUntil(Date.now() + r.retryAfter * 1000); }
  };
  const verify = async (v) => {
    const c = String(v != null ? v : code);
    if (c.length !== 6 || busy) return;
    setBusy("verify"); setErr(null);
    const r = await act.verifyCode(c);
    setBusy(null);
    if (!r.ok) { setErr(r.error); setCode(""); }
  };
  React.useEffect(() => { send(); }, []);
  return (
    <div className="sync-flow">
      <div className="sync-flow-head">
        <h3 className="sync-flow-title">Email me a code</h3>
        <p className="sync-flow-sub">{sent ? "A 6-digit code is on its way to " + (email || "your account's email") + ". It works for 10 minutes." : "Sending a 6-digit code to " + (email || "your account's email") + "."}</p>
      </div>
      <OtpInput value={code} onChange={(v) => { setCode(v); if (v.length === 6) verify(v); }} invalid={!!err} autoFocus />
      {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      <div className="sync-flow-foot">
        <A.Button icon="arrow-left" onClick={onBack} disabled={!!busy}>Back</A.Button>
        <div className="sync-flow-foot-end">
          <A.Button onClick={send} loading={busy === "send"} disabled={!!busy || left > 0}>{left > 0 ? "Send again in " + left + "s" : "Send again"}</A.Button>
          <A.Button variant="primary" onClick={() => verify()} loading={busy === "verify"} disabled={code.length !== 6 || !!busy}>Verify</A.Button>
        </div>
      </div>
    </div>
  );
}

// Link a device: a QR code of the payload for a phone, the plain code for a
// desktop, and the 10 minute expiry.
function LinkDialog({ onClose }) {
  const [link, setLink] = React.useState(null);
  const [err, setErr] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const now = useNow(1000);
  const make = async () => {
    setBusy(true); setErr(null); setCopied(false);
    const r = await act.linkCreate();
    setBusy(false);
    if (r.ok) setLink(r); else setErr(r.error);
  };
  React.useEffect(() => { make(); }, []);
  const left = link && link.expiresAt ? link.expiresAt - now : null;
  const over = left != null && left <= 0;
  const copy = () => { act.copyValue(link.code); setCopied(true); ui.toast({ title: "Copied link code", description: "It works once, for 10 minutes.", icon: "copy" }); };
  return (
    <A.Dialog open onClose={onClose} size="sm" className="link-dialog" bodyClassName="link-body" icon="qr-code" title="Link a device"
      description="On the new device, choose Sign in to your APM account. Scan this code with a phone, or type it on a computer."
      footerStart={link && !over ? <PairTimer left={left} /> : null}
      footer={over || err ? <><A.Button onClick={onClose}>Close</A.Button><A.Button variant="primary" icon="refresh-cw" loading={busy} onClick={make}>New code</A.Button></> : <A.Button onClick={onClose}>Done</A.Button>}>
      {err ? <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>
        : !link ? <div className="link-wait"><A.Spinner size={20} /><span>Making a code</span></div>
        : over ? <div className="link-wait"><A.Icon name="clock" size={20} /><span>This code expired. Make a new one.</span></div>
        : <>
          <A.QRCode value={link.payload} size={184} label="QR code to link a device" />
          <div className="link-code">
            <span className="link-code-value" aria-label={"Link code " + link.code.split("").join(" ")}>{groupCode(link.code)}</span>
            <A.Button size="sm" icon={copied ? "check" : "copy"} onClick={copy}>{copied ? "Copied" : "Copy"}</A.Button>
          </div>
          <p className="pair-note"><A.Icon name="shield-check" size={14} />The code works once. You still see the new device in your list, and can revoke it.</p>
        </>}
    </A.Dialog>
  );
}
register("link-device", LinkDialog);

// device.pending: another device asks to join. Shown over any view while the
// vault is unlocked, one at a time when several wait. Closing it is not a
// denial: it comes back on the next unlock, from the sidebar, or in Settings.
function ApprovalDialog({ d, onClose, place }) {
  const [busy, setBusy] = React.useState(null);
  const [err, setErr] = React.useState(null);
  const decide = async (yes) => {
    if (busy) return;
    setBusy(yes ? "yes" : "no"); setErr(null);
    const r = await (yes ? act.deviceApprove(d.id) : act.deviceDeny(d.id));
    setBusy(null);
    if (r.ok || r.code === "not_found") { if (onClose) onClose(true); }
    else setErr(r.error);
  };
  const title = deviceTitle(d) + " wants to sync with your account";
  return (
    <A.Dialog open onClose={() => onClose && onClose(false)} size="sm" className="pair-dialog" bodyClassName="pair-body" title={title}
      footerStart={d.createdAt || place ? <span className="pair-ttl">{d.createdAt ? <><A.Icon name="clock" size={13} />Asked {since(d.createdAt)}</> : null}{place ? (d.createdAt ? " · " : "") + place : null}</span> : null}
      footer={<><A.Button onClick={() => decide(false)} loading={busy === "no"} disabled={!!busy}>Deny</A.Button><A.Button variant="primary" onClick={() => decide(true)} loading={busy === "yes"} disabled={!!busy}>Approve</A.Button></>}>
      <span className="sync-device-tile"><A.Icon name={A.platformInfo(d.platform).icon} size={22} /></span>
      <div className="pair-head">
        <h2 className="pair-title">{title}</h2>
        <p className="pair-sub">Once approved, it gets every item in this vault and keeps them in sync.</p>
      </div>
      {d.words.length ? <A.ApprovalWords words={d.words} size="md" className="sync-prompt-words" /> : null}
      <p className="pair-note"><A.Icon name="shield-check" size={14} />{d.words.length ? "Check that " + (d.name || "the new device") + " shows the same 4 words. Only approve devices you own." : "Only approve devices you own."}</p>
      {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
    </A.Dialog>
  );
}
function ReviewDialog({ device, onClose }) { return <ApprovalDialog d={device} onClose={onClose} />; }
register("device-review", ReviewDialog);

export function ApprovalHost() {
  const prompts = useStore((s) => s.account.prompts);
  const unlocked = useStore((s) => s.session.unlocked);
  const d = prompts[0];
  if (!d || !unlocked) return null;
  const place = prompts.length > 1 ? "1 of " + prompts.length + " requests" : null;
  return <ApprovalDialog key={d.id} d={d} place={place} onClose={(done) => { if (!done) act.dismissPrompt(d.id); }} />;
}

// keys.changed: the master password changed on another device.
function KeysDialog({ onClose }) {
  const [pw, setPw] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const go = async () => {
    if (!pw || busy) return;
    setBusy(true); setErr(null);
    const r = await act.updatePassword(pw);
    setBusy(false);
    if (r.ok) { ui.toast({ title: "Master password updated", description: "This vault now opens with the new one, and sync is back on.", icon: "key-round" }); onClose(); }
    else setErr(r.error);
  };
  return (
    <A.Dialog open onClose={onClose} size="sm" icon="key-round" title="Enter your new master password" description="Your master password was changed on another device. Enter the new one to keep syncing."
      footer={<><A.Button onClick={onClose} disabled={busy}>Later</A.Button><A.Button variant="primary" loading={busy} disabled={!pw} onClick={go}>Update password</A.Button></>}>
      <div className="stack-12">
        <A.Input label="New master password" type="password" size="lg" icon="lock" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} autoComplete="current-password" autoFocus invalid={!!err} />
        {err ? <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint> : <p className="sync-fine">APM re-encrypts this vault with it. The old password stops working here too.</p>}
      </div>
    </A.Dialog>
  );
}
register("sync-password", KeysDialog);

export function KeysHost() {
  const changed = useStore((s) => s.account.keysChanged);
  const unlocked = useStore((s) => s.session.unlocked);
  const [later, setLater] = React.useState(false);
  React.useEffect(() => { if (!changed) setLater(false); }, [changed]);
  if (!changed || !unlocked || later) return null;
  return <KeysDialog onClose={() => setLater(true)} />;
}

// Sidebar foot, above the sync line: sign-in requests whose prompt was
// closed. The prompt itself shows over any view while one is queued.
export function SidebarSignIns() {
  const acc = useStore((s) => s.account);
  if (!syncView(acc)) return null;
  const waiting = pendingRequests(acc).length;
  if (!waiting || acc.prompts.length) return null;
  return (
    <button type="button" className="side-alert" onClick={() => { ui.drawer(false); act.reviewPending(); }}>
      <A.Icon name="smartphone" size={14} />
      <span><b>{waiting} sign-in request{waiting === 1 ? "" : "s"}</b> waiting for approval</span>
      <A.Icon name="chevron-right" size={13} />
    </button>
  );
}

// Sidebar foot: one quiet line, only while signed in.
export function SidebarSync({ onOpen }) {
  const acc = useStore((s) => s.account);
  const now = useNow(30000);
  const v = syncView(acc);
  if (!v) return null;
  const st = acc.status;
  const p = v.progress;
  const detail = p && p.total ? p.done.toLocaleString("en-US") + " of " + p.total.toLocaleString("en-US")
    : v.state === "idle" && v.lastSync ? (now - v.lastSync < 45000 ? "Just now" : since(v.lastSync, now)) : null;
  return (
    <button type="button" className="side-sync" onClick={onOpen} title={(st.profile.name ? st.profile.name + " · " : "") + st.email + (v.error ? " · " + v.error : "")}>
      <A.Avatar name={st.profile.name || st.email} src={st.profile.image} size={18} />
      <A.SyncStatus state={v.state} detail={detail}>{v.word}</A.SyncStatus>
    </button>
  );
}

// Welcome, no vault yet: sign in, get approved, then the first pull.
// A vault already exists here: the account's vault goes in a new file, and
// the app switches to it the way Open a vault does. The old file is untouched.
const dirOf = (p) => String(p || "").replace(/[\\/][^\\/]*$/, "");
const sepOf = (p) => (String(p || "").includes("\\") && !String(p || "").includes("/") ? "\\" : "/");
async function switchVault(path) { await window.apm.app.setVaultPath(path); return act.refreshStatus(); }

export function SignInNew({ onCancel, existing: existingProp }) {
  // The app's vault path changes once it switches files; keep the original.
  const [existing] = React.useState(existingProp || null);
  const acc = useStore((s) => s.account);
  const st = acc.status;
  const [target, setTarget] = React.useState(() => (existing ? dirOf(existing) + sepOf(existing) + "apm-sync-vault.dat" : null));
  const choose = async () => {
    const p = await window.apm.dialog.save({ title: "Where to keep the account's vault", defaultPath: target, filters: [{ name: "APM vault", extensions: ["dat"] }] });
    if (p) { setTarget(p); setErr(null); }
  };
  const restore = async () => { if (existing) { try { await switchVault(existing); } catch (e) {} } };
  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [link, setLink] = React.useState(null);
  const [phase, setPhase] = React.useState("form");
  const [err, setErr] = React.useState(null);
  const onEmail = (v) => { const l = parseLink(v); if (l) { setLink(l.payload); setEmail(l.email); } else setEmail(v); };
  const submit = async () => {
    if (!email.trim() || !pw || phase !== "form") return;
    setPhase("working"); setErr(null);
    if (existing) {
      if (target === existing) { setPhase("form"); setErr("That is the vault you already have. Choose a new file."); return; }
      let s2 = null;
      try { s2 = await switchVault(target); } catch (e) { setPhase("form"); setErr((e && e.message) || "Can't use that file."); await restore(); return; }
      if (s2 && s2.exists) { await restore(); setPhase("form"); setErr("A vault already exists in that file. Choose another one."); return; }
    }
    const r = await act.signInNew(email, pw, existing ? target : null);
    if (!r.ok) { await restore(); setPhase("form"); setErr(r.code === "cancelled" ? null : r.error); return; }
    setPhase("done");
    if (!(await act.finishSignInNew())) { setPhase("form"); setErr("Signed in, but the vault didn't open. Unlock it with your master password."); onCancel(); }
  };
  const cancel = async () => { if (phase !== "form") await act.signOut(); };
  const pending = phase === "working" && st && st.signedIn && st.device && st.device.status === "pending";
  const pulling = phase === "done" || (phase === "working" && st && st.signedIn && st.device && st.device.status === "approved");
  const head = (icon, title, sub) => (
    <div className="rec-head">
      <span className="rec-icon"><A.Icon name={icon} size={20} /></span>
      <h1 className="title-1">{title}</h1>
      {sub && <p className="auth-sub">{sub}</p>}
    </div>
  );
  if (pending) {
    return (
      <AuthFrame wide>
        {head("smartphone", "Approve this device", "Signed in as " + st.email + ". One more step: approve this device from one that already syncs.")}
        <div className="rec-card"><PendingFlow status={st} autoLink={link} onCancel={cancel} cancelLabel="Cancel sign-in" /></div>
      </AuthFrame>
    );
  }
  if (phase !== "form") {
    const syncing = pulling;
    return (
      <AuthFrame wide>
        {head(syncing ? "cloud-check" : "log-in", syncing ? "Getting your vault" : "Signing in", syncing ? "Downloading and decrypting your items. A large vault can take a minute." : "Checking your email and master password.")}
        <div className="rec-card sync-progress">
          {syncing && st && st.sync.progress ? <A.SyncProgress {...st.sync.progress} className="sync-first-pull" /> : <A.Progress indeterminate label={syncing ? "Getting your vault" : "Signing in"} />}
          <span className="sync-machinery">{syncing ? "XChaCha20-Poly1305 · decrypting on this device" : "Deriving your sign-in key · Argon2id · t=3 · 64 MiB · p=4"}</span>
          {!syncing && <div className="rec-foot"><A.Button onClick={cancel}>Cancel</A.Button></div>}
        </div>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame wide>
      {head("cloud", "Sign in to your APM account", "Get your vault from a device that already syncs. Your account's master password becomes this device's master password.")}
      <form className="rec-card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <A.Input label="Email" type="email" value={email} onChange={(e) => onEmail(e.target.value)} autoFocus autoComplete="username" icon="at-sign" size="lg" hint={link ? "Filled in from the link code. It approves this device after you sign in." : "Or paste a link code from another device."} />
        <A.Input label="Master password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" icon="lock" size="lg" />
        {existing && <div className="vault-target">
          <div className="vault-target-text"><span className="apm-label">New vault file</span><span className="mono-small vault-target-path">{tildify(target)}</span></div>
          <A.Button size="sm" icon="folder-open" onClick={choose}>Change</A.Button>
        </div>}
        {existing && <p className="sync-fine">Your current vault stays as it is. Switch between them with Open an existing vault.</p>}
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
        <p className="sync-fine">Your master password never leaves this device. APM sends the server a key derived from it with Argon2id, and every item is decrypted here.</p>
        <div className="rec-foot">
          <A.Button icon="arrow-left" onClick={onCancel}>Back</A.Button>
          <A.Button type="submit" variant="primary" disabled={!email.trim() || !pw}>Sign in</A.Button>
        </div>
      </form>
    </AuthFrame>
  );
}
