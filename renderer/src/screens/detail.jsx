import { A } from "../lib/ds.js";
import { Cli } from "../ui/kit.jsx";
import U from "../lib/util.js";
import { useStore, A as act, store } from "../lib/store.js";
import * as K from "../lib/keys.js";
import { getType, titleOf, primaryValue, passwordKey, byAi, isSecretKind } from "../lib/types.js";
import { ui, useUi, openUrl, usePhone } from "../lib/ui.js";
import { wt, useWt, findingsFor, trustFor, runFix, fixLabel, fixIcon, SEV_TONE, LEVEL_TONE, LEVEL_LABEL } from "../lib/watchtower.js";
import { FieldView, FieldEdit, copied, parseOtpauth } from "./fields.jsx";
import { SPACE_COLORS } from "./spaces.jsx";
import { iconFor, useIcons } from "../lib/icons.js";

const cx = U.cx;

// ownTotp shapes a login's own 2FA key like an Authenticator item, so every
// place that shows or copies codes treats both the same way.
export function ownTotp(it) {
  if (it.type !== "password" || !it.f.totp) return null;
  const host = String(it.f.website || "").replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "").toLowerCase();
  return { id: it.id, type: "totp", space: it.space, fav: it.fav, f: { account: it.f.account, secret: it.f.totp, domain: host }, own: true, login: it };
}
export function linkedTotp(disk, it) {
  if (it.type !== "password") return null;
  const own = ownTotp(it);
  if (own) return own;
  const name = String(it.f.account || "").toLowerCase();
  const host = String(it.f.website || "").replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
  return disk.items.find((x) => x.type === "totp" && x.f.secret && ((String(x.f.account || "").toLowerCase() === name) || (host && String(x.f.domain || "").toLowerCase() === host))) || null;
}
export function linkedLogin(disk, it) {
  if (it.type !== "totp") return null;
  const name = String(it.f.account || "").toLowerCase();
  return disk.items.find((x) => x.type === "password" && String(x.f.account || "").toLowerCase() === name) || null;
}

export function SpaceChip({ name, disk }) {
  const sp = disk.spaces.find((s) => s.name === name);
  return <span className="spacechip"><i style={{ background: SPACE_COLORS[sp ? sp.color : 7] }} />{name || "Default"}</span>;
}

export function itemMenu(it, disk, extra) {
  const t = getType(it.type);
  const pk = passwordKey(it.type);
  const clip = disk.settings.clipboard;
  const keys = store.get().prefs.keys;
  const items = [];
  if (t.primary && primaryValue(it)) items.push({ label: "Copy " + (t.fields.find((x) => x.key === t.primary) || { label: "secret" }).label.toLowerCase(), icon: "copy", kbd: K.kbd("copy-password", keys), onSelect: () => { copied(t.fields.find((x) => x.key === t.primary).label, primaryValue(it), true, clip); act.used(it.id); } });
  if (it.f.username) items.push({ label: "Copy username", icon: "user", kbd: K.kbd("copy-username", keys), onSelect: () => copied("username", it.f.username, false, clip) });
  const tot = linkedTotp(disk, it) || (it.type === "totp" ? it : null);
  if (tot) items.push({ label: "Copy one-time code", icon: "timer", kbd: K.kbd("copy-otp", keys), onSelect: async () => { const c = await A.totp(tot.f.secret.replace(/\s/g, "")); copied("one-time code", c, true, clip); } });
  const site = it.f.website || (Array.isArray(it.f.urls) ? it.f.urls.find(Boolean) : "");
  if (site) items.push({ label: "Open website", icon: "external-link", kbd: K.kbd("open-website", keys), onSelect: () => openUrl(site) });
  items.push({ separator: true });
  items.push({ label: it.fav ? "Remove from favorites" : "Add to favorites", icon: "star", onSelect: () => act.favItems([it.id], !it.fav) });
  items.push({ label: "Edit", icon: "pencil", kbd: K.kbd("edit", keys), onSelect: () => { ui.select(it.id); ui.edit(it.id); } });
  items.push({ label: "Duplicate", icon: "copy-plus", onSelect: async () => { const c = await act.duplicate(it.id); if (c) { ui.select(c.id); ui.toast({ title: "Duplicated " + titleOf(it) }); } } });
  items.push({ label: "Move to space…", icon: "folder", onSelect: () => ui.open("move", { ids: [it.id] }) });
  items.push({ label: "Quick look", icon: "eye", kbd: K.kbd("quick-look", keys), onSelect: () => ui.quick(it.id) });
  if (pk) items.push({ label: "Change password…", icon: "refresh-cw", onSelect: () => { ui.select(it.id); ui.edit(it.id); } });
  if (extra) items.push(...extra);
  items.push({ separator: true });
  items.push({ label: "Delete", icon: "trash-2", danger: true, kbd: K.kbd("delete", keys), onSelect: () => ui.open("delete", { ids: [it.id] }) });
  return items;
}

export function Detail({ item: it }) {
  const disk = useStore((s) => s.disk);
  const session = useStore((s) => s.session);
  const u = useUi();
  const w = useWt();
  const [tab, setTab] = React.useState("item");
  useIcons();
  const phone = usePhone();
  const editing = u.editing === it.id;
  const t = getType(it.type);
  React.useEffect(() => { setTab("item"); }, [it.id]);
  if (editing) return <EditItem it={it} />;
  const issues = findingsFor(w, it.id);
  const tot = linkedTotp(disk, it);
  const login = linkedLogin(disk, it);
  const trust = trustFor(w, it.id);
  const clip = disk.settings.clipboard;
  const ro = session.readonly;
  const fields = t.fields.filter((f) => f.key !== t.titleKey);
  return (
    <section className="detail" aria-label={titleOf(it)}>
      <A.PaneBar className="detail-bar drag">
        {phone && <A.IconButton icon="arrow-left" label="Back" className="phone-back" onClick={() => ui.select(null)} />}
        <A.Breadcrumbs className="crumbs nodrag" items={[{ icon: t.icon, label: t.plural, onClick: () => ui.go({ view: "vault", filter: "type:" + it.type }) }]} current={titleOf(it)} />
        <div className="detail-actions nodrag">
          <A.IconButton icon="star" label={it.fav ? "Remove from favorites" : "Add to favorites"} filled={it.fav} active={it.fav} onClick={() => act.favItems([it.id], !it.fav)} />
          <A.IconButton icon="history" label="Version history" active={tab === "versions"} onClick={() => setTab(tab === "versions" ? "item" : "versions")} />
          <A.IconButton icon="activity" label="Details and activity" active={tab === "meta"} onClick={() => setTab(tab === "meta" ? "item" : "meta")} />
          <span className="bar-gap" />
          <A.Button variant="secondary" size="sm" icon="pencil" onClick={() => ui.edit(it.id)} disabled={ro}>Edit</A.Button>
          <A.Menu align="end" width={250} trigger={<A.IconButton icon="ellipsis" label="More actions" tip={false} />} items={itemMenu(it, disk)} />
        </div>
      </A.PaneBar>
      <div className="detail-scroll">
        <div className="detail-body" key={it.id + tab}>
          <A.ItemHero icon={<A.ItemIcon name={titleOf(it)} size="lg" icon={it.type === "password" ? undefined : t.icon} src={iconFor(it)} />} title={titleOf(it)} badges={<>
            <A.Badge icon={t.icon}>{t.label}</A.Badge>
            <SpaceChip name={it.space} disk={disk} />
            {(tot || it.type === "totp") && <A.Badge tone="success" icon="shield-check">2FA on</A.Badge>}
            {it.passkeys && it.passkeys.length > 0 && <A.Badge tone="accent" icon="fingerprint">{it.passkeys.length === 1 ? "Passkey" : it.passkeys.length + " passkeys"}</A.Badge>}
            {byAi(it) && <A.Badge icon="bot">Added by AI</A.Badge>}
          </>}>
            <A.Identifier space={it.space || "Default"} type={it.type} name={titleOf(it)} title="Identifier used by pm. Click to copy." onClick={() => { A.copyText((it.space || "Default") + ":" + it.type + ":" + titleOf(it)); ui.toast({ title: "Identifier copied", tone: "neutral", icon: "copy" }); }} />
            <Cli cmd={"pm get \"" + titleOf(it) + "\""} />
          </A.ItemHero>
          {tab === "item" && <>
            {issues.slice(0, 2).map((x) => (
              <A.Callout key={x.id} tone={SEV_TONE[x.severity]} title={x.title} action={x.fixes[0] ? <A.Button size="sm" icon={fixIcon(x.fixes[0])} onClick={() => runFix(x.fixes[0], x, it)} disabled={ro && !String(x.fixes[0]).startsWith("settings:") && x.fixes[0] !== "open_change_url"}>{fixLabel(x.fixes[0])}</A.Button> : null}>{x.body}</A.Callout>
            ))}
            {issues.length > 2 && <A.Button variant="link" className="detail-more-issues" onClick={() => ui.go({ view: "watchtower", tab: "findings", item: it.id })}>{U.n(issues.length - 2, "more finding")} in Watchtower</A.Button>}
            <A.FieldGroup>
              {fields.map((f) => <FieldView key={f.key} def={f} value={it.f[f.key]} item={it} clip={clip} onUseCode={(c) => act.useCode(it.id, c)} />)}
              {tot && !tot.own && <A.SecretField label="One-time code" icon="timer" totp={tot.f.secret.replace(/\s/g, "")} onCopy={(l, v) => copied(l, v, true, clip)} extra={<A.IconButton icon="link-2" label={"From Authenticator: " + titleOf(tot)} onClick={() => ui.select(tot.id)} />} />}
              {login && <A.SecretField label="Used by" icon="link-2" value={<A.Button variant="link" onClick={() => ui.select(login.id)}>{titleOf(login)} login</A.Button>} copyable={false} />}
              {(it.passkeys || []).length > 0 && <PasskeyRows it={it} />}
              {!fields.some((f) => it.f[f.key] && (!Array.isArray(it.f[f.key]) || it.f[f.key].length)) && !tot && !(it.passkeys || []).length && <div className="fields-empty">No details yet. <A.Button variant="link" onClick={() => ui.edit(it.id)}>Add some</A.Button></div>}
            </A.FieldGroup>
            <A.MetaLine>
              {it.created > 0 && <span>Created {U.date(it.created)}</span>}
              {it.modified > 0 && <span>Modified {U.agoLong(it.modified)}</span>}
              {(it.versions || []).length > 0 ? <A.Button variant="link" onClick={() => setTab("versions")}><A.Icon name="history" size={12} />{U.n(it.versions.length, "earlier version")}</A.Button> : <span>No earlier versions</span>}
              {trust && <span className={"trust-inline is-" + trust.level}>Trust {trust.score}</span>}
            </A.MetaLine>
          </>}
          {tab === "versions" && <Versions it={it} />}
          {tab === "meta" && <Meta it={it} trust={trust} />}
        </div>
      </div>
    </section>
  );
}

function PasskeyRows({ it }) {
  const [editing, setEditing] = React.useState(null);
  const [label, setLabel] = React.useState("");
  return it.passkeys.map((p) => editing === p.id ? (
    <A.SecretField key={p.id} label="Passkey" icon="fingerprint" copyable={false} value={
      <form className="pkrow-edit" onSubmit={async (e) => { e.preventDefault(); const r = await act.passkeyRename(p.credentialId, label); setEditing(null); if (r.ok) ui.toast({ title: "Passkey renamed" }); }}>
        <A.Input size="sm" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Passkey name" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } }} />
        <A.Button size="sm" variant="primary" type="submit">Save</A.Button>
        <A.Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</A.Button>
      </form>} />
  ) : (
    <A.SecretField key={p.id} label="Passkey" icon="fingerprint" copyable={false} value={p.label || p.userName} extra={<>
      <A.IconButton icon="pencil" label="Rename passkey" onClick={() => { setEditing(p.id); setLabel(p.label || ""); }} />
      <A.IconButton icon="trash-2" label="Remove passkey" onClick={() => ui.open("confirm", { title: "Remove this passkey?", description: "You will no longer be able to sign in to " + p.rpId + " with it. Removing it here does not remove it from the website's account settings.", icon: "fingerprint", tone: "danger", confirm: "Remove passkey", onConfirm: async () => { const r = await act.passkeyRemove(p.credentialId); if (r.ok) ui.toast({ title: "Passkey removed" }); } })} />
    </>}>
      <span className="pkrow-meta">{p.rpId} · {p.lastUsedAt ? "used " + U.agoLong(p.lastUsedAt) : "never used"} · {U.n(p.signCount || 0, "sign-in")}</span>
    </A.SecretField>
  ));
}

function EditPasskeys({ it }) {
  if (it.passkeys && it.passkeys.length) return <div className="section" id="fe-passkeys"><A.SectionHeading title="Passkeys" /><A.FieldGroup><PasskeyRows it={it} /></A.FieldGroup></div>;
  return (
    <div className="section" id="fe-passkeys">
      <A.SectionHeading title="Passkeys" />
      <div className="fields-empty"><A.Icon name="fingerprint" size={14} />No passkeys yet. When a site offers to create one, the APM browser extension saves it to this login.</div>
    </div>
  );
}

function diffVal(x) {
  if (x == null || x === "" || (Array.isArray(x) && !x.length)) return "empty";
  if (Array.isArray(x)) return x.map((y) => (y && typeof y === "object" ? y.label || "field" : y)).join(", ");
  return String(x);
}

function diffKeys(a, b) { const ks = new Set(Object.keys(a || {}).concat(Object.keys(b || {}))); return Array.from(ks).filter((k) => JSON.stringify((a || {})[k]) !== JSON.stringify((b || {})[k])); }

function Versions({ it }) {
  const t = getType(it.type);
  const vs = it.versions || [];
  const labelOf = (k) => (t.fields.find((x) => x.key === k) || { label: k }).label;
  return (
    <div className="section">
      <A.SectionHeading title="Version history" aside="Kept inside the item. Whole-vault history lives in History." />
      <A.Timeline>
        <A.TimelineItem current title="Current version" meta={it.modified ? U.dateTime(it.modified) : "Now"} aside={<A.Badge size="sm">Now</A.Badge>} />
        {vs.length === 0 && <A.TimelineItem meta="No earlier versions. APM keeps up to 20 per item." />}
        {vs.map((v, i) => { const prev = i === 0 ? it.f : vs[i - 1].f; const changed = diffKeys(v.f, prev); return (
          <A.TimelineItem key={i} title={U.dateTime(v.ts)} meta={changed.length ? "Changed " + changed.map(labelOf).join(", ").toLowerCase() : "No field changes"}
            aside={<A.Button size="sm" variant="ghost" icon="rotate-ccw" onClick={() => ui.open("confirm", { title: "Restore this version?", description: "The current values become a new version, so you can undo this too.", icon: "rotate-ccw", confirm: "Restore version", onConfirm: async () => { const r = await act.restoreVersion(it.id, i); if (r.ok) ui.toast({ title: "Version restored" }); } })}>Restore</A.Button>}>
            {changed.slice(0, 3).map((k) => { const secret = isSecretKind((t.fields.find((x) => x.key === k) || {}).kind); return <A.DiffRow key={k} label={labelOf(k)} from={secret ? "••••••" : diffVal(v.f[k])} to={secret ? "••••••" : diffVal(prev[k])} />; })}
          </A.TimelineItem>
        ); })}
      </A.Timeline>
    </div>
  );
}

function Meta({ it, trust }) {
  const disk = useStore((s) => s.disk);
  const since = it.rotated || it.created;
  const events = disk.history.filter((h) => h.identifier === titleOf(it) && h.category === it.type).slice(0, 12);
  return (
    <>
      {trust && <div className="section">
        <A.SectionHeading title="Trust score" aside={<A.Badge tone={LEVEL_TONE[trust.level]} dot>{LEVEL_LABEL[trust.level]}</A.Badge>} />
        <div className="trustcard">
          <div className="trustnum"><b>{trust.score}</b><span>/ 100</span></div>
          <div className="trustbar"><A.Progress value={trust.score} tone={LEVEL_TONE[trust.level] === "accent" ? undefined : LEVEL_TONE[trust.level]} /></div>
          <div className="trustfactors">{trust.reasons.length ? trust.reasons.map((r) => <div key={r.text} className="trustf"><span>{r.text}</span><span className="mono-small">{r.delta}</span></div>) : <div className="trustf"><span>No risk factors</span><span className="mono-small">0</span></div>}</div>
        </div>
      </div>}
      <div className="section">
        <A.SectionHeading title="Details" />
        <A.FieldGroup>
          <A.SettingRow title="Privilege" description="How much damage this secret could do. Root and admin lower the trust score.">
            <A.Select size="sm" value={it.privilege || "none"} onChange={(v) => act.patchMeta(it.id, { privilege: v === "none" ? "" : v }, "Set privilege on " + titleOf(it))} options={[{ value: "none", label: "Normal" }, { value: "elevated", label: "Elevated" }, { value: "admin", label: "Admin" }, { value: "root", label: "Root" }, { value: "critical", label: "Critical" }]} />
          </A.SettingRow>
          <A.SettingRow title="Exposed" description="Mark a secret you know leaked. Watchtower flags it and its trust score drops until you change it.">
            <A.Switch checked={!!it.exposed} onChange={(v) => wt.markExposed(it.id, v)} label="Exposed" />
          </A.SettingRow>
          <A.SecretField label="Space" icon="layers" copyable={false} value={<SpaceChip name={it.space} disk={disk} />} />
          <A.SecretField label="Created" icon="calendar" copyable={false} value={(it.created ? U.dateTime(it.created) : "Before APM tracked it") + " by " + (byAi(it) ? "an AI client" : "you")} />
          <A.SecretField label="Last used" icon="clock" copyable={false} value={(it.used ? U.agoLong(it.used) : "Never") + " · " + it.uses + " time" + (it.uses === 1 ? "" : "s")} />
          <A.SecretField label="Last rotated" icon="history" copyable={false} value={since ? U.date(since) + " · " + U.n(Math.max(0, Math.floor((Date.now() - since) / 86400000)), "day") : "Unknown"} />
          <A.SecretField label="Category key" icon="tag" mono value={it.type + "|" + titleOf(it) + "|" + (it.space || "default")} />
          <A.SecretField label="Item ID" icon="hash" mono value={it.id} />
        </A.FieldGroup>
      </div>
      <div className="section">
        <A.SectionHeading title="Activity" aside="From the signed in-vault history" />
        <A.Table className="activity">{events.map((e, i) => <A.TableRow key={i}><A.Badge size="sm" tone={e.action === "DEL" ? "danger" : e.action === "ADD" ? "success" : "neutral"}>{e.action}</A.Badge><span>{e.action === "GET" ? "Viewed or copied" : e.action === "ADD" ? "Added" : e.action === "DEL" ? "Deleted" : e.action === "MERGE" ? "Merged" : "Edited"}</span><span className="muted">{U.dateTime(e.ts)}</span><A.Icon name="check-check" size={13} className="verified-ic" /></A.TableRow>)}</A.Table>
      </div>
    </>
  );
}

function EditItem({ it }) {
  const disk = useStore((s) => s.disk);
  const t = getType(it.type);
  const [f, setF] = React.useState(() => JSON.parse(JSON.stringify(it.f)));
  const [space, setSpace] = React.useState(it.space || "");
  const [err, setErr] = React.useState(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(it.f) || space !== (it.space || "");
  const [busy, setBusy] = React.useState(false);
  // Watchtower opens the editor at the field a fix needs.
  const [focus] = React.useState(() => ui.get().editFocus);
  useIcons();
  React.useEffect(() => {
    if (!focus || !focus.field) return;
    const t = setTimeout(() => { const el = document.getElementById("fe-" + focus.field); if (!el) return; el.scrollIntoView({ block: "center" }); if (el.focus && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) el.focus({ preventScroll: true }); }, 60);
    return () => clearTimeout(t);
  }, []);
  const save = async () => {
    if (busy || !dirty) return;
    const miss = t.fields.find((x) => x.required && (f[x.key] == null || f[x.key] === "" || (Array.isArray(f[x.key]) && !f[x.key].length)));
    if (miss) { setErr("“" + miss.label + "” is required."); return; }
    const data = Object.assign({}, f);
    if (it.type === "password" && data.totp) { const p = parseOtpauth(data.totp); if (p) data.totp = p.secret; data.totp = String(data.totp).replace(/[\s-]/g, "").toUpperCase(); if (!/^[A-Z2-7]+=*$/.test(data.totp)) { setErr("That two-factor setup key is not valid. Paste the key or the otpauth:// link the site shows."); return; } }
    if (Array.isArray(data.fields)) data.fields = data.fields.filter((x) => x && (String(x.label || "").trim() || String(x.value || "").trim()));
    if (it.type === "totp") { const p = parseOtpauth(data.secret); if (p) data.secret = p.secret; data.secret = String(data.secret).replace(/\s/g, "").toUpperCase(); if (!/^[A-Z2-7]+=*$/.test(data.secret)) { setErr("That setup key is not valid base32."); return; } }
    setBusy(true);
    const r = await act.updateItem(it.id, { f: data, space });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    ui.edit(null);
    ui.toast({ title: "Saved " + (data[t.titleKey] || t.label) });
  };
  const cancel = () => { if (dirty) ui.open("confirm", { title: "Discard your changes?", description: "Edits to this item have not been saved.", icon: "triangle-alert", tone: "warning", confirm: "Discard", onConfirm: () => ui.edit(null) }); else ui.edit(null); };
  React.useEffect(() => {
    const k = (e) => { if (K.matches(e, "save", store.get().prefs.keys)) { e.preventDefault(); save(); } if (e.key === "Escape" && !document.querySelector(".apm-overlay,.popover")) { e.preventDefault(); cancel(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  return (
    <section className="detail is-editing" aria-label={"Edit " + titleOf(it)}>
      <A.PaneBar className="detail-bar drag">
        <A.Breadcrumbs className="crumbs nodrag" items={[{ icon: "pencil", label: "Editing", accent: true }]} current={titleOf(it)} />
        <div className="detail-actions nodrag">
          <A.Button variant="ghost" size="sm" onClick={cancel}>Cancel</A.Button>
          <A.Button variant="primary" size="sm" icon="check" kbd={K.kbd("save", store.get().prefs.keys)} onClick={save} disabled={!dirty} loading={busy}>Save</A.Button>
        </div>
      </A.PaneBar>
      <div className="detail-scroll">
        <div className="detail-body edit-body">
          <A.ItemHero icon={<A.ItemIcon name={f[t.titleKey] || t.label} size="lg" icon={it.type === "password" ? undefined : t.icon} src={iconFor(it)} />}
            title={<input className="title-input" value={f[t.titleKey] || ""} onChange={(e) => setF({ ...f, [t.titleKey]: e.target.value })} placeholder={t.label + " name"} aria-label="Name" autoFocus={!focus} />}
            badges={<A.Badge icon={t.icon}>{t.label}</A.Badge>} />
          <div className="edit-grid">
            {t.fields.filter((x) => x.key !== t.titleKey).map((x) => <FieldEdit key={x.key} def={x} value={f[x.key]} onChange={(v) => setF({ ...f, [x.key]: v })} generate={!!(focus && focus.generate && focus.field === x.key)} />)}
            <A.Select label="Space" icon="layers" value={space} onChange={setSpace} options={[{ value: "", label: "Default" }].concat(disk.spaces.map((s) => ({ value: s.name, label: s.name })))} />
          </div>
          {it.type === "password" && <EditPasskeys it={it} />}
          {err && <A.Hint tone="danger" icon="triangle-alert">{err}</A.Hint>}
          <p className="help">Saving keeps the current values as a version you can restore. Press {K.kbd("save", store.get().prefs.keys) && <><A.Kbd keys={K.kbd("save", store.get().prefs.keys)} /> to save, </>}<A.Kbd keys={K.kbd("cancel-edit")} /> to cancel.</p>
        </div>
      </div>
    </section>
  );
}
