// Builds the app for the system it runs on, into release/.
//
//   node scripts/release.mjs          installers: a universal .dmg, a .exe for
//                                     x64 and ARM64, or .AppImage, .deb and .tar.gz
//   node scripts/release.mjs --dir    just the app, for this machine
//   --src <path>                      build pm from a local copy, not the release tag
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGETS = {
  darwin: { flag: "--mac", formats: ["dmg"], arches: ["arm64", "x64"], packArch: ["universal"] },
  win32: { flag: "--win", formats: ["nsis"], arches: ["x64", "arm64"], packArch: ["x64", "arm64"] },
  linux: { flag: "--linux", formats: ["AppImage", "deb", "tar.gz"], arches: ["x64"], packArch: ["x64"] }
};

function run(script, args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: root, stdio: "inherit" });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status || 1);
}

const target = TARGETS[process.platform];
if (!target) {
  console.error("APM does not build on " + process.platform + ".");
  process.exit(1);
}
const dirOnly = process.argv.includes("--dir");
const srcAt = process.argv.indexOf("--src");
const src = srcAt >= 0 ? ["--src", process.argv[srcAt + 1]] : [];
const formats = dirOnly ? ["dir"] : target.formats;
const arches = dirOnly ? [process.arch] : target.arches;
const packArch = dirOnly ? [process.arch] : target.packArch;

run("scripts/build-renderer.mjs", []);
run("scripts/build-native.mjs", []);
// electron-builder.yml takes each architecture's pm from its own folder.
const exe = process.platform === "win32" ? "pm.exe" : "pm";
for (const arch of arches) run("scripts/build-backend.mjs", ["--release", "--arch", arch, "--out", path.join("bin", arch, exe), ...src]);

fs.rmSync(path.join(root, "release"), { recursive: true, force: true });
run("node_modules/electron-builder/cli.js", [target.flag, ...formats, ...packArch.map((a) => "--" + a), "--publish", "never"]);
