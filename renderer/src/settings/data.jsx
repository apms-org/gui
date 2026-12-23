import { A } from "../lib/ds.js";
import U from "../lib/util.js";
import { useStore, A as act } from "../lib/store.js";
import { ui } from "../lib/ui.js";
import { Card, Head } from "./common.jsx";
import { Cli } from "../ui/kit.jsx";

export function ImportExport() {
  const disk = useStore((s) => s.disk);
  const lastExport = disk.audit.find((e) => e.action === "DATA_EXPORTED");
  const lastImport = disk.audit.find((e) => e.action === "DATA_IMPORTED");
  const passkeys = disk.items.reduce((n, i) => n + (i.passkeys ? i.passkeys.length : 0), 0);
  return (
    <>
      <Head title="Import and export" description="Move your vault in and out of APM, passkeys included. You review every item before anything is written, and exports can be encrypted with a separate password." />
      <div className="io">
        <A.ChoiceTile variant="card" icon="file-up" title="Import" disabled={disk.readonly} onClick={() => ui.open("import")}
          description="1Password, Bitwarden, KeePass, Credential Exchange, browser CSV or an APM export. Passkeys come along where the source includes them."
          meta={lastImport ? "Last import " + U.ago(lastImport.ts) : "Nothing imported yet"} footer={<Cli cmd="pm import <file>" />} />
        <A.ChoiceTile variant="card" icon="file-down" title="Export" onClick={() => ui.open("export")}
          description={"APM with every item type, Credential Exchange or Bitwarden with passkeys, or CSV and text. " + (passkeys ? U.n(passkeys, "passkey") + " can come along." : "")}
          meta={lastExport ? "Last export " + U.ago(lastExport.ts) : "Never exported"} footer={<Cli cmd="pm export --format cxf" />} />
        <A.ChoiceTile variant="card" icon="arrow-up-down" title="Compare" onClick={() => ui.open("compare")}
          description="Check an export or backup against your vault: what is only in the file, what changed and what is new since. Restore what you lost."
          meta="Nothing changes until you restore" footer={<Cli cmd="pm export compare <file>" />} />
      </div>
      <Card title="Encrypted backup" description="A byte-for-byte copy of vault.dat. It opens with your current master password and nothing else, and you can compare it with your vault later."

        footer={<A.Button size="sm" icon="download" onClick={() => act.backup()}>Save a backup</A.Button>} />
    </>
  );
}
