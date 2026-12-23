import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { register } from "../lib/registry.js";
import { PROFILES, CIPHERS, describe, unlockTime, isSlow } from "../lib/profiles.js";
import { NewPasswordFields, passwordOk } from "../screens/auth.jsx";
import { Cli } from "../ui/kit.jsx";
import { Levels, CipherRow } from "../ui/encryption.jsx";
import { Card, Head } from "./common.jsx";

const cx = U.cx;

// Security emails. pm sends one after every sensitive action and puts the
// masked address in meta.noticeEmail ("" when there is none) and in the
// action's result as notice.
export const noticeLine = (hint) => (hint ? "APM will email " + hint + " about this." : "");
export const NO_NOTICE = "Add an alert email to get notified about changes like this.";
export const noticeText = (m) => noticeLine(m && m.noticeEmail) || NO_NOTICE;
// joins a sentence and the notice line for a toast or dialog.
export const withNotice = (text, hint) => [text, noticeLine(hint)].filter(Boolean).join(" ");
export function NoticeHint({ m }) {
  return <A.Hint icon="mail">{noticeText(m)}</A.Hint>;
}

export const profileOf = (meta) => {
  if (meta.profile !== "custom" && PROFILES[meta.profile]) return Object.assign({}, PROFILES[meta.profile], { cipher: meta.cipher || PROFILES[meta.profile].cipher });
  const c = meta.custom || {};
  return { name: c.name || "Custom", kdf: c.kdf || "Argon2id", time: c.time || 3, memory: c.memory || 64, threads: c.threads || 2, salt: c.saltLen || c.salt || 16, nonce: c.nonceLen || c.nonce || 12, cipher: c.cipher || meta.cipher || "AES-256-GCM" };
};
const isCustom = (m) => m.profile === "custom";

export function Security() {
  const disk = useStore((s) => s.disk);
  const status = useStore((s) => s.status) || {};
  const st = disk.settings;
  const m = disk.meta;
  const tid = status.touchId || {};
  const lastPw = disk.audit.find((e) => e.action === "MASTER_PASSWORD_CHANGED" || e.action === "RECOVERY_COMPLETED" || e.action === "PASSWORD_CHANGED");
  const touch = (v) => {
    if (!v) { ui.open("confirm", { title: U.os("Turn off Touch ID?"), description: U.os("The Keychain entry that holds your master password is deleted. pm and the app both ask for the password again.") + " " + noticeText(m), icon: "fingerprint", confirm: "Turn off", onConfirm: async () => { const r = await act.touchIdSet(false); if (r.ok) ui.toast({ title: U.os("Touch ID removed"), description: withNotice(U.os("The Keychain entry was deleted."), r.notice), icon: "fingerprint" }); else ui.toast({ title: r.error, tone: "danger" }); } }); return; }
    ui.open("touchid-setup");
  };
  const changed = lastPw ? "Last changed " + U.agoLong(lastPw.ts) + "." : m.created ? "Not changed since the vault was created " + U.date(m.created) + "." : "Change it any time. Recovery methods keep working.";
  return (
    <>
      <Head title="Security" description="How the vault is unlocked, when it locks and how it is encrypted." />
      <Card title="Unlock" flush footNote={<Cli cmd="pm auth change" />} cli="pm auth touchid status">
        <A.SettingRow icon="key-round" title="Master password" description={"The only key to this vault. APM cannot see it or reset it without a recovery method. " + changed}>
          <A.Button size="sm" onClick={() => ui.open("change-password")} disabled={disk.readonly}>Change master password</A.Button>
        </A.SettingRow>
        <A.SettingRow icon="fingerprint" title={U.os("Unlock with Touch ID")} description={tid.available ? U.os("Your master password is kept in the macOS Keychain and released only after a fingerprint check. pm uses the same entry.") : U.os("Touch ID is not available on this Mac.")}>
          <A.Switch label={U.os("Touch ID")} checked={!!(tid.configured || disk.auth.touchId)} disabled={!tid.available} onChange={touch} />
        </A.SettingRow>
        {typeof m.lockoutAfter === "number" && <Lockout m={m} disk={disk} />}
      </Card>
      <VaultLock />
      <Encryption m={m} readonly={disk.readonly} />
    </>
  );
}

// One choice, how long an unlock takes against how hard the vault is to crack.
// Everything else (cipher, Argon2id numbers, pm commands) sits under Advanced.
function Encryption({ m, readonly }) {
  const P = profileOf(m);
  const legacy = m.profile === "legacy";
  const custom = isCustom(m);
  const pick = (id) => { if (id === "custom") ui.open("profile-custom"); else if (id !== m.profile) ui.open("reencrypt", { profile: id, cipher: m.cipher }); };
  return (
    <Card title="Encryption" description="Your vault is always encrypted. Stronger levels are harder to crack but unlock more slowly.">
      <div className="stack-12">
        {legacy && <A.Callout tone="warning" title="This vault uses the old Legacy level">It is easier to crack and lowers your Watchtower score. Pick a level to upgrade.</A.Callout>}
        <Levels value={m.profile} custom={custom ? P : null} onChange={pick} disabled={readonly} />
      </div>
      <A.Disclosure summary={P.kdf + " · " + m.cipher}>
        <CipherRow value={m.cipher} disabled={readonly || legacy} onChange={(v) => ui.open("reencrypt", { profile: m.profile, cipher: v })} />
        <A.SettingRow title="Key derivation" description={<span className="mono-small">{describe(P)} | {P.salt}-byte salt</span>}>
          <A.Button size="sm" onClick={() => ui.open("profile-custom")} disabled={readonly}>{custom ? "Edit custom profile…" : "Custom profile…"}</A.Button>
        </A.SettingRow>
        <div className="enc-cli"><Cli cmd={custom ? "pm profile edit" : "pm profile set " + m.profile} /><Cli cmd="pm cinfo" /></div>
      </A.Disclosure>
    </Card>
  );
}

// The Vault (photos, videos and audio) can ask again before it shows its
// files. It is a gate in the app, not encryption: say so. A file's own
// password is the real extra encryption.
const VAULT_LOCK = [
  { value: "none", label: "Off", line: "Off. The Vault opens with the rest of the vault." },
  { value: "master", label: U.os("Touch ID or master password"), line: U.os("Asks for Touch ID or your master password before it shows the Vault.") },
  { value: "password", label: "Vault password", line: "Asks for a separate Vault password before it shows the Vault." }
];
function VaultLock() {
  const m = useStore((s) => s.media);
  const readonly = useStore((s) => !!(s.disk && s.disk.readonly));
  React.useEffect(() => { if (!m.loaded) act.mediaList(); }, []);
  if (!m.supported) return null;
  const cur = VAULT_LOCK.find((x) => x.value === m.lock.mode) || VAULT_LOCK[0];
  return (
    <Card title="Vault lock" flush cli={"pm vault lock " + m.lock.mode}
      footNote={<span className="small muted">The Vault lock hides files inside APM; it doesn't encrypt them again, so your master password still opens them. To protect one file further, give it its own password in the Vault. That password really encrypts the file, and APM can't recover it.</span>}>
      <A.SettingRow icon="images" title="Lock the Vault" description={cur.line} htmlFor="vault-lock">
        <A.Select id="vault-lock" size="sm" value={m.lock.mode} disabled={readonly} onChange={(v) => { if (v !== m.lock.mode) ui.open("vault-lock", { mode: v }); }} options={VAULT_LOCK.map((x) => ({ value: x.value, label: x.label }))} />
      </A.SettingRow>
    </Card>
  );
}

function VaultLockDialog({ mode, onClose }) {
  const [current, setCurrent] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const needNew = mode === "password";
  const mismatch = needNew && again && pw !== again;
  const ok = current && (!needNew || (pw && pw === again));
  const label = (VAULT_LOCK.find((x) => x.value === mode) || VAULT_LOCK[0]).label;
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true); setErr(null);
    const r = await act.mediaSetLock(mode, { current, password: pw });
    setBusy(false);
    if (!r.ok) { setErr(r.code === "wrong_password" ? "That isn't your master password." : r.error); return; }
    ui.toast({ title: mode === "none" ? "Vault lock turned off" : "Vault lock: " + label, icon: mode === "none" ? "lock-open" : "lock" });
    onClose();
  };
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="sm" icon={mode === "none" ? "lock-open" : "lock"} title={mode === "none" ? "Turn off the Vault lock?" : "Lock the Vault with " + (mode === "password" ? "a Vault password" : U.os("Touch ID or your master password"))}
      description={mode === "none" ? "The Vault will open with the rest of the vault. Files with their own password stay encrypted." : mode === "password" ? "Pick a password only for the Vault. It hides the Vault in APM; your master password can still open the files." : "The Vault asks again before it shows its files, until APM locks."}
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!ok} onClick={save}>{mode === "none" ? "Turn off" : "Save lock"}</A.Button></>}>
      <div className="stack-12">
        <A.Input label="Master password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !needNew) save(); }} autoComplete="current-password" autoFocus />
        {needNew && <A.Input label="New Vault password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />}
        {needNew && <A.Input label="Type it again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} autoComplete="new-password" invalid={!!mismatch} hint={mismatch ? "The passwords don't match." : null} hintTone={mismatch ? "danger" : undefined} />}
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}
register("vault-lock", VaultLockDialog);

// Opt-in: after N wrong master passwords in a row the vault opens only with
// recovery. Off, wrong passwords only make the next try wait. Only the
// recovery key (with its email) or trustee shares open the vault then, so
// pm and the engine refuse it without one; recovery codes and a passkey are
// extra checks, not a way in.
function Lockout({ m, disk }) {
  const r = disk.recovery;
  const ready = !!(r.key && (r.email || r.quorum));
  const n = Number(m.lockoutAfter) || 0;
  const set = (v) => {
    const next = Number(v) || 0;
    if (!next) { act.meta({ lockoutAfter: 0 }); return; }
    ui.open("confirm", { title: "Require recovery after " + next + " wrong passwords?", description: "After " + next + " wrong master passwords in a row, from pm or this app, the vault opens only with your recovery key or trustees. Waits between tries still apply before that. " + noticeText(m), icon: "life-buoy", tone: "warning", confirm: "Turn on", onConfirm: () => act.meta({ lockoutAfter: next }) });
  };
  return (
    <A.SettingRow icon="life-buoy" title="Require recovery after wrong passwords" htmlFor="lockout" description={!ready && !n ? "Set up a recovery key or trustee shares first. Until then, wrong passwords only make you wait." : n && !ready ? "On, but there is no recovery key or trustee shares, so nothing could open the vault after " + n + " wrong passwords. Turn it off." : n ? "On. After " + n + " wrong passwords in a row, the vault opens only with recovery." : "Off. Wrong passwords only make the next try wait, up to an hour."}>
      <A.Select id="lockout" size="sm" value={String(n)} disabled={disk.readonly || (!ready && !n)} onChange={set} options={[{ value: "0", label: "Off" }, { value: "5", label: "After 5" }, { value: "10", label: "After 10" }, { value: "20", label: "After 20" }].concat(n && ![5, 10, 20].includes(n) ? [{ value: String(n), label: "After " + n }] : [])} />
    </A.SettingRow>
  );
}

function TouchIdDialog({ onClose }) {
  const meta = useStore((s) => (s.disk ? s.disk.meta : null));
  const [pw, setPw] = React.useState("");
  const [err, setErr] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const go = async () => {
    if (!pw) return;
    setBusy(true); setErr(null);
    const r = await act.touchIdSet(true, pw);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    ui.toast({ title: U.os("Touch ID is on"), description: withNotice("Next time, unlock with your fingerprint.", r.notice), icon: "fingerprint" });
    onClose();
  };
  return (
    <A.Dialog open onClose={onClose} size="sm" icon="fingerprint" title={U.os("Set up Touch ID")} description={U.os("Confirm your master password. macOS stores it in the Keychain and asks for your fingerprint before releasing it.")}
      footer={<><A.Button onClick={onClose}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!pw} onClick={go}>{U.os("Turn on Touch ID")}</A.Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); go(); }}>
        <A.Input label="Master password" type="password" icon="lock" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} invalid={!!err} hint={err} autoFocus autoComplete="current-password" />
      </form>
      {meta && <NoticeHint m={meta} />}
    </A.Dialog>
  );
}

function ChangePasswordDialog({ onClose }) {
  const disk = useStore((s) => s.disk);
  const [cur, setCur] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [cf, setCf] = React.useState("");
  const [err, setErr] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const go = async () => {
    if (!passwordOk(pw, cf)) return;
    if (pw === cur) { setErr("The new password must be different."); return; }
    setBusy(true);
    const r = await act.changePassword(cur, pw);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    ui.toast({ title: "Master password changed", description: withNotice(disk.auth.touchId ? U.os("Touch ID keeps working. The Keychain entry was updated.") : "Use it the next time you unlock.", r.notice), icon: "key-round" });
    onClose();
  };
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="md" icon="key-round" title="Change master password" description="The vault is re-encrypted with a key from the new password. Recovery methods keep working."
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} disabled={!cur || !passwordOk(pw, cf)} onClick={go}>Change password</A.Button></>}>
      <form className="stack-16" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <A.Input label="Current master password" type="password" icon="lock" value={cur} onChange={(e) => { setCur(e.target.value); setErr(null); }} invalid={!!err} hint={err} autoFocus autoComplete="current-password" />
        <div className="divider" />
        <NewPasswordFields value={pw} confirm={cf} onValue={setPw} onConfirm={setCf} />
        <NoticeHint m={disk.meta} />
      </form>
    </A.Dialog>
  );
}

// Confirms a new level, cipher or custom profile, then encrypts the vault again.
function ReencryptDialog({ profile, cipher, custom, onClose }) {
  const disk = useStore((s) => s.disk);
  const m = disk.meta;
  const from = profileOf(m);
  const to = custom || (profile === m.profile ? from : PROFILES[profile]);
  const name = profile === m.profile && !custom ? cipher : to.name;
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const same = unlockTime(from) === unlockTime(to);
  const run = async () => {
    setBusy(true); setErr(null);
    const r = await act.setProfile(profile, profile === "custom" ? { name: to.name, kdf: "Argon2id", time: to.time, memory: to.memory, threads: to.threads, saltLen: to.salt, nonceLen: to.nonce, cipher } : null, cipher);
    if (!r.ok) { setBusy(false); setErr(r.error); return; }
    ui.toast({ title: "Switched to " + name, description: withNotice("Your vault was encrypted again.", r.notice), icon: "shield-check" });
    onClose();
  };
  const row = (label, a, b) => <A.TableRow><span className="cmp-l">{label}</span><span className="mono-small">{a}</span><A.Icon name="arrow-right" size={12} className="muted" /><span className={cx("mono-small", a !== b && "cmp-new")}>{b}</span></A.TableRow>;
  return (
    <A.Dialog open onClose={busy ? undefined : onClose} size="md" icon="shield" title={"Switch to " + name + "?"}
      description={"APM encrypts your whole vault again. Keep the app open until it finishes. " + (same ? "Unlocking takes as long as before." : "Unlocking will take " + unlockTime(to) + " instead of " + unlockTime(from) + ".")}
      footer={<><A.Button onClick={onClose} disabled={busy}>Cancel</A.Button><A.Button variant="primary" loading={busy} onClick={run}>Switch</A.Button></>}>
      <div className="stack-12">
        {!busy && to.memory >= 512 && to.memory > from.memory && <A.Callout tone="warning" title={"Unlocking will need " + to.memory + " MiB of free memory"}>An older phone or a small server that opens this vault may be slow or fail to unlock it.</A.Callout>}
        <NoticeHint m={m} />
        {busy ? <A.KeyDerivation title="Encrypting your vault" detail={describe(to)} /> : (
          <A.Disclosure title="Details">
            <A.Table className="cmp" variant="inset">
              {row("Key derivation", from.kdf, to.kdf)}
              {row("Time cost", from.time.toLocaleString(), to.time.toLocaleString())}
              {row("Memory", from.memory ? from.memory + " MiB" : "none", to.memory + " MiB")}
              {row("Threads", String(from.threads), String(to.threads))}
              {row("Cipher", m.cipher, cipher)}
            </A.Table>
          </A.Disclosure>
        )}
        {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
      </div>
    </A.Dialog>
  );
}

function CustomProfileDialog({ onClose }) {
  const disk = useStore((s) => s.disk);
  const base = isCustom(disk.meta) ? profileOf(disk.meta) : PROFILES.hardened;
  const [p, setP] = React.useState({ name: isCustom(disk.meta) ? base.name : "My profile", kdf: "Argon2id", time: base.time, memory: base.memory, threads: base.threads, salt: base.salt, nonce: base.nonce, cipher: disk.meta.cipher });
  const set = (k) => (v) => setP(Object.assign({}, p, { [k]: v }, k === "cipher" ? { nonce: v === "XChaCha20-Poly1305" ? 24 : 12 } : {}));
  return (
    <A.Dialog open onClose={onClose} size="md" icon="sliders-horizontal" title="Custom profile" description="Same knobs as pm profile create. Parameters are stored in the vault header so any copy of pm can unlock it."
      footerStart={<span className={cx("est", isSlow(p) && "is-warning")}><A.Icon name="timer" size={13} />Unlocks in {unlockTime(p)}</span>}
      footer={<><A.Button onClick={onClose}>Cancel</A.Button><A.Button variant="primary" disabled={!p.name.trim()} onClick={() => ui.open("reencrypt", { profile: "custom", cipher: p.cipher, custom: Object.assign({}, p, { name: p.name.trim() }) })}>Continue</A.Button></>}>
      <div className="stack-16">
        <A.Input label="Name" value={p.name} onChange={(e) => set("name")(e.target.value)} maxLength={32} />
        <Knob label="Time cost" hint="Passes over memory" min={1} max={10} value={p.time} onChange={set("time")} fmt={(v) => v} />
        <Knob label="Memory" hint="Per guess" min={64} max={1024} step={64} value={p.memory} onChange={set("memory")} fmt={(v) => v + " MiB"} />
        <Knob label="Parallelism" hint="Threads" min={1} max={8} value={p.threads} onChange={set("threads")} fmt={(v) => v} />
        <div className="grid-2">
          <A.Select label="Salt" value={String(p.salt)} onChange={(v) => set("salt")(Number(v))} options={[{ value: "16", label: "16 bytes" }, { value: "32", label: "32 bytes" }]} />
          <A.Select label="Cipher" value={p.cipher} onChange={set("cipher")} options={CIPHERS} />
        </div>
      </div>
    </A.Dialog>
  );
}

function Knob({ label, hint, min, max, step, value, onChange, fmt }) {
  const id = "k-" + label.replace(/\s/g, "");
  return (
    <A.Slider id={id} title={label} description={hint} label={label} min={min} max={max} step={step || 1} value={value} onChange={onChange} readout={fmt} />
  );
}

register("change-password", ChangePasswordDialog);
register("touchid-setup", TouchIdDialog);
register("reencrypt", ReencryptDialog);
register("profile-custom", CustomProfileDialog);
