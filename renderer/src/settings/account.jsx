import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, store, A as act, syncView } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { Card, Head, useNow } from "./common.jsx";
import { PendingFlow } from "../screens/sync.jsx";
import { avatarFromFile } from "../lib/image.js";

// Settings, Account and sync. Signed out it explains APM Sync once and offers
// Sign in and Create account; nothing else in the app mentions it.

const since = (ts, now) => { const a = U.ago(ts, now); return a === "now" ? "just now" : /^\d/.test(a) ? a + " ago" : a; };
const HEAD = "Optional. Keep this vault in sync across your devices. Without an account, it stays on this device only.";

export function AccountSync() {
  const acc = useStore((s) => s.account);
  const st = acc.status;
  React.useEffect(() => { act.accountStatus(); }, []);
  const signedIn = !!(st && st.signedIn);
  const approved = signedIn && !(st.device && st.device.status === "pending") && !st.needsEmailVerification;
  React.useEffect(() => { if (approved) act.devicesList(); }, [approved]);
  if (acc.supported === false) {
    return (
      <>
        <Head title="Account and sync" description={HEAD} />
        <Card title="APM Sync"><A.Callout tone="neutral" icon="info">This version of pm doesn't have APM Sync yet. Update APM to use it.</A.Callout></Card>
      </>
    );
  }
  if (!signedIn) return <SignedOut />;
  if (st.needsEmailVerification) return <Verify st={st} />;
  if (st.device && st.device.status === "pending") {
    return (
      <>
        <Head title="Account and sync" description={"Signed in as " + st.email + ". Approve this device to start syncing."} />
        <Card title="Finish setting up this device" footer={<A.Button size="sm" icon="log-out" onClick={() => act.signOut()}>Sign out</A.Button>}>
          <PendingFlow status={st} />
        </Card>
      </>
    );
  }
  return <SignedIn acc={acc} st={st} />;
}

const FACTS = [
  ["lock", "End-to-end encrypted", "Items are encrypted on this device with XChaCha20-Poly1305 before they leave it. The server stores data it can't read."],
  ["key-round", "Your master password stays here", "Your account uses this vault's master password. The server only gets a key derived from it with Argon2id."],
  ["cloud", "Stored in APM Cloud", "Creating an account moves this vault, Vault files included, to APM Cloud. This device keeps an encrypted copy for when you're offline."]
];

function SignedOut() {
  return (
    <>
      <Head title="Account and sync" description={HEAD} />
      <Card title="APM Sync" footer={<><A.Button size="sm" onClick={() => ui.open("account-signin")}>Sign in</A.Button><A.Button size="sm" variant="primary" onClick={() => ui.open("account-create")}>Create account</A.Button></>}>
        <ul className="sync-facts">
          {FACTS.map(([icon, title, body]) => <li key={icon}><span className="sync-facts-icon"><A.Icon name={icon} size={16} /></span><div><b>{title}</b><span>{body}</span></div></li>)}
        </ul>
      </Card>
    </>
  );
}

// Neon Auth emails a 6-digit code after sign-up. Resend waits 30s, or as
// long as the server asks.
const RESEND_WAIT = 30000;
export function VerifyEmailForm({ email, justSent, onDone }) {
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(null);
  const [err, setErr] = React.useState(null);
  const [until, setUntil] = React.useState(() => (justSent ? Date.now() + RESEND_WAIT : 0));
  const now = useNow(1000);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const verify = async (v) => {
    const c = String(v != null ? v : code);
    if (c.length !== 6 || busy) return;
    setBusy("verify"); setErr(null);
    const r = await act.verifyEmail(c);
    setBusy(null);
    if (r.ok) { ui.toast({ title: "Email verified", description: "Sync is on for this vault.", icon: "circle-check" }); if (onDone) onDone(); }
    else { setErr(r.error); setCode(""); }
  };
  const resend = async () => {
    setBusy("send"); setErr(null);
    const r = await act.resendVerification();
    setBusy(null);
    if (r.ok) { setUntil(Date.now() + RESEND_WAIT); ui.toast({ title: "Sent a new code", description: "To " + email + ". It replaces the last one.", icon: "mail" }); }
    else { setErr(r.error); if (r.retryAfter) setUntil(Date.now() + r.retryAfter * 1000); }
  };
  return (
    <div className="sync-flow">
      <p className="sync-flow-sub">Enter the 6-digit code sent to <b className="sync-strong">{email}</b>. Sync starts once it's verified.</p>
      <A.OtpInput value={code} onChange={(v) => { setCode(v); if (v.length === 6) verify(v); }} invalid={!!err} autoFocus />
      {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      <div className="sync-flow-foot">
        <A.Button onClick={resend} loading={busy === "send"} disabled={!!busy || left > 0}>{left > 0 ? "Resend in " + left + "s" : "Resend code"}</A.Button>
        <A.Button variant="primary" onClick={() => verify()} loading={busy === "verify"} disabled={code.length !== 6 || !!busy}>Verify</A.Button>
      </div>
    </div>
  );
}

function Verify({ st }) {
  return (
    <>
      <Head title="Account and sync" description={HEAD} />
      <Card title="Verify your email" footer={<A.Button size="sm" icon="log-out" onClick={() => act.signOut()}>Use another email</A.Button>}>
        <VerifyEmailForm email={st.email} />
      </Card>
    </>
  );
}

function SignedIn({ acc, st }) {
  const now = useNow(30000);
  const v = syncView(acc) || { state: "off" };
  const [busy, setBusy] = React.useState(null);
  const me = st.device || {};
  // Pending first, then this device, then the most recently active.
  const pending = acc.devices.filter((d) => d.status === "pending");
  const others = acc.devices.filter((d) => d.status === "approved").sort((a, b) => (b.id === me.id) - (a.id === me.id) || (b.lastSeen || 0) - (a.lastSeen || 0));
  if (me.id && !others.some((d) => d.id === me.id)) others.unshift(Object.assign({}, me, { lastSeen: Date.now() }));
  const sync = st.sync;
  const toggle = async (on) => { setBusy("toggle"); const r = await act.syncEnabled(on); setBusy(null); if (!r.ok) ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert" }); };
  const syncNow = async () => { setBusy("now"); const r = await act.syncNow(); setBusy(null); if (!r.ok) ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert" }); };
  const revoke = (d) => ui.open("confirm", { title: "Revoke “" + (d.name || "this device") + "”?", description: "It stops syncing and signs out of your account the next time it connects. The vault already on it stays there.", icon: "log-out", tone: "danger", confirm: "Revoke device", onConfirm: async () => { const r = await act.deviceRevoke(d.id); if (!r.ok) ui.toast({ title: r.error, tone: "danger", icon: "triangle-alert" }); } });
  const del = () => ui.open("account-delete", { otherCount: others.filter((d) => d.id !== me.id).length });
  const cloud = st.storage === "cloud";
  const media = useStore((s) => s.media);
  React.useEffect(() => { if (!media.loaded) act.mediaList(); }, []);
  // Signed out, a cloud vault leaves this device, so ask first.
  const signOut = () => {
    if (!cloud) { act.signOut(); return; }
    ui.open("confirm", { title: "Sign out of APM?", icon: "log-out", tone: "danger", confirm: "Sign out", onConfirm: () => act.signOut(),
      description: "The vault leaves this device: its encrypted offline copy is erased, Vault files included. APM Cloud and your other devices keep it, and signing in again brings it back." });
  };
  const last = sync.lastSync ? "Last synced " + since(sync.lastSync, now) + "." : "Not synced yet.";
  const statusLine = acc.keysChanged ? "Your master password was changed on another device. Enter the new one to keep syncing."
    : !sync.enabled ? "Nothing leaves this device while sync is off."
    : v.state === "error" ? (sync.error || "Sync stopped.") + " " + last
    : v.state === "offline" ? "APM retries on its own. " + last
    : last;
  const detail = (d) => d.id === me.id ? "Active now" : d.lastSeen ? "Active " + since(d.lastSeen, now) : d.createdAt ? "Added " + U.date(d.createdAt) : "";
  return (
    <>
      <Head title="Account and sync" description={HEAD} />
      {st.convertedNotice && <A.Callout className="account-notice" tone="accent" icon="cloud-check" title="Your vault moved to APM Cloud" action={<A.Button size="sm" variant="ghost" onClick={() => act.dismissNotice()}>Dismiss</A.Button>}>{st.convertedNotice}</A.Callout>}
      <Card title="Account" flush>
        <A.SettingRow className="account-row" leading={<A.Avatar name={st.profile.name || st.email} src={st.profile.image} size={40} />} title={st.profile.name || st.email}
          description={st.profile.name ? st.email : "Signed in"}>
          <A.Button size="sm" icon="pencil" onClick={() => ui.open("account-profile")}>Edit profile</A.Button>
          <A.Button size="sm" icon="log-out" onClick={signOut}>Sign out</A.Button>
        </A.SettingRow>
        <A.SettingRow icon={cloud ? "cloud" : "hard-drive"} title="Storage"
          description={cloud ? "Cloud vault — stored end-to-end encrypted in APM Cloud" + (st.offlineCopy ? ", with an encrypted offline copy on this device" : ". This device has no offline copy yet; it saves one after the next sync") + "." : "Local vault — only on this device."}>
          {cloud && media.usage && <A.UsageMeter className="account-usage" label="Vault files" used={media.usage.used} quota={media.usage.quota} />}
        </A.SettingRow>
      </Card>
      <Card title="Sync" flush>
        {!cloud && <A.SettingRow title="Sync this vault" description="Changes upload a few seconds after you save, and changes from your other devices arrive as they happen.">
          <A.Switch label="Sync this vault" checked={sync.enabled} disabled={busy === "toggle"} onChange={toggle} />
        </A.SettingRow>}
        <A.SettingRow title={<A.SyncStatus state={v.state} size="md">{v.word}</A.SyncStatus>} description={v.state === "syncing" && !acc.keysChanged ? <A.SyncProgress {...(v.progress || { phase: "pull", done: 0, total: 0 })} className="sync-row-progress" /> : statusLine}>
          {acc.keysChanged ? <A.Button size="sm" icon="key-round" onClick={() => ui.open("sync-password")}>Enter password</A.Button>
            : sync.enabled ? <A.Button size="sm" icon="refresh-cw" disabled={busy === "now" || v.state === "syncing"} onClick={syncNow}>Sync now</A.Button> : null}
        </A.SettingRow>
      </Card>
      <Card title="Devices" description="Every device on your account. A new device needs your approval before it gets anything." flush
        actions={<A.Button size="sm" icon="qr-code" onClick={() => ui.open("link-device")}>Link a device</A.Button>}>
        {pending.map((d) => <A.DeviceRow key={d.id} name={d.name} platform={d.platform} pending detail={d.createdAt ? "Asked " + since(d.createdAt, now) : null}
          actions={<A.Button size="sm" onClick={() => ui.open("device-review", { device: d })}>Review</A.Button>} />)}
        {others.map((d) => <A.DeviceRow key={d.id} name={d.name} platform={d.platform} current={d.id === me.id} detail={detail(d)}
          actions={d.id === me.id ? null : <A.Menu align="end" width={200} trigger={<A.IconButton icon="ellipsis" label={"More for " + (d.name || "this device")} />} items={[{ label: "Revoke device", icon: "log-out", danger: true, onSelect: () => revoke(d) }]} />} />)}
      </Card>
      <Card danger title="Danger zone" flush>
        <A.SettingRow danger icon="trash-2" title="Delete your APM account" description="Deletes the account and everything in APM Cloud. This device keeps a full copy of the vault; every other device is erased."><A.Button size="sm" variant="danger" onClick={del}>Delete account</A.Button></A.SettingRow>
      </Card>
    </>
  );
}

function SignInDialog({ onClose }) {
  const [email, setEmail] = React.useState("");
  const [bad, setBad] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const go = async () => {
    if (!email.trim() || busy) return;
    setBusy(true); setErr(null);
    const r = await act.signIn(email);
    setBusy(false);
    if (r.ok) onClose(); else { setErr(r.error); setBad(r.code === "invalid" || r.code === "wrong_password"); }
  };
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon="log-in" title="Sign in to your APM account" description="APM signs in with this vault's master password. Your account must use the same one."
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!email.trim()} onClick={go}>Sign in</A.Button></>}>
      <div className="stack-12">
        <A.Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} autoComplete="username" autoFocus invalid={bad} />
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("account-signin", SignInDialog);

function CreateDialog({ onClose }) {
  const [email, setEmail] = React.useState("");
  const [bad, setBad] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [sent, setSent] = React.useState(null);
  const go = async () => {
    if (!email.trim() || busy) return;
    setBusy(true); setErr(null);
    const r = await act.signUp(email);
    setBusy(false);
    if (!r.ok) { setErr(r.error); setBad(r.code === "invalid" || r.code === "wrong_password"); return; }
    const st = store.get().account.status;
    if (st && st.needsEmailVerification) setSent(st.email || email.trim()); else onClose();
  };
  if (sent) {
    return (
      <A.Dialog open onClose={onClose} size="sm" icon="mail" title="Check your email" footer={<A.Button onClick={onClose}>Later</A.Button>}>
        <VerifyEmailForm email={sent} justSent onDone={onClose} />
      </A.Dialog>
    );
  }
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon="user-round" title="Create an APM account"
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!email.trim()} onClick={go}>Create account</A.Button></>}>
      <div className="stack-12">
        <A.Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} autoComplete="username" autoFocus invalid={bad} />
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
        <ul className="sync-facts is-compact">
          <li><span className="sync-facts-icon"><A.Icon name="key-round" size={15} /></span><div><b>No new password</b><span>The account uses this vault's master password. Every device you add opens with it.</span></div></li>
          <li><span className="sync-facts-icon"><A.Icon name="lock" size={15} /></span><div><b>It never leaves this device</b><span>APM sends a key derived from it with Argon2id, which can't decrypt anything.</span></div></li>
          <li><span className="sync-facts-icon"><A.Icon name="cloud" size={15} /></span><div><b>Your vault moves to APM Cloud</b><span>End-to-end encrypted, Vault files included, with 500 MB for files. This device keeps an encrypted copy for when you're offline.</span></div></li>
        </ul>
      </div>
    </A.Dialog>
  );
}
register("account-create", CreateDialog);

// pm downloads the whole vault, Vault files included, writes vault.dat here
// and erases every other device. There is no option to keep them.
function DeleteAccountDialog({ otherCount, onClose }) {
  const deleting = useStore((s) => s.account.deleting);
  const [typed, setTyped] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const ready = typed.trim().toLowerCase() === "delete";
  const go = async () => {
    if (!ready || busy) return;
    setBusy(true); setErr(null);
    const r = await act.deleteAccount();
    setBusy(false);
    if (r.ok) onClose();
    else setErr(r.error || "The account wasn't deleted. Nothing changed; try again.");
  };
  const others = otherCount > 0 ? "your other " + U.n(otherCount, "device") : "any other device on this account";
  const p = busy && deleting;
  const progress = !p ? null : p.phase === "writing" ? "Writing vault.dat on this device" : p.total ? "Downloading " + p.done + " of " + U.n(p.total, "file") : "Downloading the vault";
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon="trash-2" tone="danger" title="Delete your APM account?"
      description="This deletes the account, its devices and everything stored in APM Cloud."
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="danger" loading={busy} disabled={!ready} onClick={go}>Delete account</A.Button></>}>
      <div className="stack-16">
        <ul className="sync-facts is-compact">
          <li><span className="sync-facts-icon"><A.Icon name="hard-drive" size={15} /></span><div><b>This device keeps a full copy</b><span>APM downloads the whole vault, Vault files included, and saves it as vault.dat here. Keep APM open until it finishes.</span></div></li>
          <li><span className="sync-facts-icon is-danger"><A.Icon name="triangle-alert" size={15} /></span><div><b>Every other device is erased</b><span>{"The vault is removed from " + others + " the next time it connects. This can't be undone."}</span></div></li>
        </ul>
        {p ? <div className="stack-6"><A.Progress value={p.total ? p.done : 0} max={p.total || 1} indeterminate={!p.total || p.phase === "writing"} label={progress} /><span className="small muted">{progress}</span></div>
          : <A.Input label='Type "delete" to confirm' value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} autoComplete="off" spellCheck={false} autoFocus />}
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("account-delete", DeleteAccountDialog);

// Edit profile: a display name and a photo, shown on this account's devices.
function ProfileDialog({ onClose }) {
  const st = useStore((s) => s.account.status) || { profile: { name: "", image: null }, email: "" };
  const [name, setName] = React.useState(st.profile.name);
  const [image, setImage] = React.useState(st.profile.image);
  const [busy, setBusy] = React.useState(null);
  const [err, setErr] = React.useState(null);
  const file = React.useRef(null);
  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setBusy("photo"); setErr(null);
    try { setImage(await avatarFromFile(f)); } catch (x) { setErr(x.message); }
    setBusy(null);
  };
  const changed = name.trim() !== st.profile.name || image !== st.profile.image;
  const save = async () => {
    if (!changed || busy) return;
    const patch = {};
    if (name.trim() !== st.profile.name) patch.name = name.trim();
    if (image !== st.profile.image) patch.image = image;
    setBusy("save"); setErr(null);
    const r = await act.updateProfile(patch);
    setBusy(null);
    if (r.ok) { ui.toast({ title: "Profile updated", description: "Your other devices show it the next time they sync.", icon: "circle-check" }); onClose(); }
    else setErr(r.error);
  };
  return (
    <A.Dialog open onClose={busy === "save" ? undefined : onClose} size="sm" icon="user-round" title="Edit profile"
      footer={<><A.Button onClick={onClose} disabled={busy === "save"}>Cancel</A.Button><A.Button variant="primary" loading={busy === "save"} disabled={!changed || busy === "photo"} onClick={save}>Save</A.Button></>}>
      <div className="stack-16">
        <div className="profile-photo">
          <A.Avatar name={name.trim() || st.email} src={image} size={72} label={image ? "Your photo" : "Your initials"} />
          <div className="profile-photo-actions">
            <A.Button size="sm" icon="upload" loading={busy === "photo"} onClick={() => file.current && file.current.click()}>{image ? "Replace photo" : "Choose photo"}</A.Button>
            {image && <A.Button size="sm" icon="trash-2" onClick={() => setImage(null)}>Remove photo</A.Button>}
            <span className="sync-fine">Cropped to a square and shrunk to 256×256 on this device.</span>
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
        </div>
        <A.Input label="Display name" value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} onKeyDown={(e) => { if (e.key === "Enter") save(); }} placeholder={st.email} autoFocus hint="Leave it empty to show your email." />
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("account-profile", ProfileDialog);
