import { A } from "../lib/ds.js";
import { PROFILES, CIPHERS, LEVELS, recommendedLevel, unlockTime } from "../lib/profiles.js";

// The encryption level and cipher controls, shared by vault setup and
// Settings, Security. The raw parameters live under Advanced in both.

// custom: the vault's own profile when no level matches it, shown as a fourth row.
export function Levels({ value, custom, onChange, disabled }) {
  const best = recommendedLevel();
  const time = (p) => <span className="small muted tnum"><span className="level-lead">Unlocks in </span>{unlockTime(p)}</span>;
  return (
    <A.ChoiceGroup columns={1} label="Encryption level" value={value} onChange={onChange}>
      {LEVELS.map((id) => (
        <A.ChoiceTile key={id} variant="list" value={id} disabled={disabled} title={PROFILES[id].name} badge={id === best ? <A.Badge size="sm">Recommended</A.Badge> : null} trailing={time(PROFILES[id])} />
      ))}
      {custom && <A.ChoiceTile variant="list" value="custom" disabled={disabled} title={custom.name} trailing={time(custom)} />}
    </A.ChoiceGroup>
  );
}

export function CipherRow({ value, onChange, disabled }) {
  return (
    <A.SettingRow title="Cipher" description="Both are equally secure. AES is faster on most computers." htmlFor="cipher">
      <A.Select id="cipher" size="sm" value={value} onChange={onChange} disabled={disabled} options={CIPHERS} />
    </A.SettingRow>
  );
}
