// Renders build/dmg-background.html into build/dmg-background.tiff, which holds
// the picture at 1x and 2x for the disk image window. macOS only.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { _electron } from "playwright-core";

const build = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "build");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "apm-dmg-"));
const main = path.join(tmp, "main.js");
fs.writeFileSync(main, `const { app, BrowserWindow } = require("electron");
app.whenReady().then(() => new BrowserWindow({ show: false, width: 660, height: 420, useContentSize: true, frame: false }).loadURL(${JSON.stringify(pathToFileURL(path.join(build, "dmg-background.html")).href)}));`);

const app = await _electron.launch({ executablePath: createRequire(import.meta.url)("electron"), args: [main, "--force-device-scale-factor=2"] });
try {
  const page = await app.firstWindow();
  await page.waitForLoadState();
  await page.evaluate(() => document.fonts.ready);
  const twice = path.join(tmp, "background@2x.png");
  const once = path.join(tmp, "background.png");
  await page.screenshot({ path: twice, clip: { x: 0, y: 0, width: 660, height: 420 } });
  execFileSync("sips", ["-z", "420", "660", twice, "--out", once], { stdio: "ignore" });
  execFileSync("tiffutil", ["-cathidpicheck", once, twice, "-out", path.join(build, "dmg-background.tiff")], { stdio: "ignore" });
  if (process.argv[2]) fs.copyFileSync(twice, process.argv[2]);
  console.log("rendered build/dmg-background.tiff");
} finally {
  await app.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
