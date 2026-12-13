// npm run debug: the app in your browser, with everything for working on it.
//
// - React development build: full error messages, component names in React
//   DevTools, and its "Open in editor" button (set the editor URL in React
//   DevTools settings to vscode://file/{path}:{line}).
// - renderer/ is rebuilt on save, with source maps, and ../design-system is
//   synced into the app on save. The page reloads itself after either.
// - pm is built first, and the vault lives in a throwaway sandbox that Ctrl+C
//   deletes. Pass --dir to keep one instead. Any web-bridge flag passes
//   through, for example npm run debug -- --dir ~/apm-web --port 4500 --mock-sync.
//
// Ctrl+C stops everything.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { watchSource } from "./sync-design-system.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_PORT = 4417;

const args = process.argv.slice(2);
const given = (name) => args.findIndex((a) => a === "--" + name || a.startsWith("--" + name + "="));
const throwaway = given("dir") < 0 ? fs.mkdtempSync(path.join(os.tmpdir(), "apm-debug-")) : null;
if (throwaway) args.push("--dir", throwaway);
const p = given("port");
const port = p < 0 ? DEFAULT_PORT : args[p].includes("=") ? args[p].split("=")[1] : args[p + 1];
if (p < 0) args.push("--port", String(port));

const node = (script, ...rest) => spawn(process.execPath, [path.join(root, "scripts", script), ...rest], { cwd: root, stdio: "inherit" });
const done = (child) => new Promise((resolve) => child.on("exit", (code) => resolve(code === 0)));
const children = [];

const stop = async () => {
  for (const c of children) { try { c.kill("SIGINT"); } catch (err) {} }
  await Promise.race([Promise.all(children.filter((c) => c.exitCode === null && c.signalCode === null).map(done)), new Promise((r) => setTimeout(r, 3000))]);
  if (throwaway) { fs.rmSync(throwaway, { recursive: true, force: true }); console.log("deleted the debug vault"); }
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

if (!(await done(node("build-backend.mjs")))) console.log("pm build failed; using the last good build");
if (!watchSource()) console.log("no design system next to GUI, so it is not synced on save");
children.push(node("build-renderer.mjs", "--watch", "--debug"));
await new Promise((r) => setTimeout(r, 1500));
children.push(node("web-bridge.mjs", "--live", ...args));

const url = "http://127.0.0.1:" + port;
if (process.platform === "darwin") setTimeout(() => spawn("open", [url], { stdio: "ignore" }), 1000);

