// Fills packaging/ with this version and the SHA-256 of the files it installs.
//
//   node scripts/render-packages.mjs <folder with the release files> <output folder>
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const [files, out] = process.argv.slice(2);
if (!files || !out) {
  console.error("Usage: node scripts/render-packages.mjs <release files> <output>");
  process.exit(1);
}

const sha256 = (name) => crypto.createHash("sha256").update(fs.readFileSync(path.join(files, name.replace("VERSION", version)))).digest("hex");

const source = path.join(root, "packaging");
for (const file of fs.readdirSync(source, { recursive: true })) {
  if (fs.statSync(path.join(source, file)).isDirectory()) continue;
  const text = fs.readFileSync(path.join(source, file), "utf8")
    .replaceAll("{{version}}", version)
    .replace(/\{\{sha256:(.+?)\}\}/g, (_, name) => sha256(name))
    .replace(/\{\{SHA256:(.+?)\}\}/g, (_, name) => sha256(name).toUpperCase());
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
  fs.writeFileSync(path.join(out, file), text);
}
console.log("packages for " + version + " written to " + out);
