import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, watch } from "rolldown";
import { vendorDir, sourceDir, outOfDate } from "./sync-design-system.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "renderer");
const dist = path.join(root, "dist");
const ds = vendorDir;
if (!fs.existsSync(path.join(ds, "bundle.js"))) {
  console.error("The vendored design system is missing from " + ds + ". Restore it from git, or run npm run ds:sync with the design system next to GUI.");
  process.exit(1);
}
const stale = outOfDate(sourceDir());
if (stale.length) console.log("note: " + sourceDir() + " has changes not synced into the app (" + stale.slice(0, 3).join(", ") + (stale.length > 3 ? ", ..." : "") + "). Run npm run ds:sync to take them.");
const watching = process.argv.includes("--watch");
// --debug: React development build, and JSX tagged with its source file so React DevTools can open it in an editor.
const debug = process.argv.includes("--debug");
const CSS_ORDER = ["base.css", "auth.css", "shell.css", "pages.css"];

const inputOptions = {
  input: path.join(src, "src", "main.jsx"),
  cwd: debug ? "/" : root,
  transform: { jsx: { runtime: "classic", pragma: "React.createElement", pragmaFrag: "React.Fragment", development: debug } },
  logLevel: "warn"
};

const outputOptions = {
  file: path.join(dist, "app.js"),
  format: "iife",
  minify: !watching,
  comments: false,
  sourcemap: watching ? "inline" : false
};

// The MCP approval panel (electron/approvals.js) is its own small page.
const approvalInput = { ...inputOptions, input: path.join(src, "src", "approval", "main.jsx") };
const approvalOutput = { ...outputOptions, file: path.join(dist, "approval.js") };

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function copyDir(from, to, filter) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const s = path.join(from, name);
    const d = path.join(to, name);
    const st = fs.statSync(s);
    if (st.isDirectory()) copyDir(s, d, filter);
    else if (!filter || filter(name)) copy(s, d);
  }
}

function writeCss() {
  const parts = CSS_ORDER.map((n) => path.join(src, "css", n)).filter((p) => fs.existsSync(p)).map((p) => fs.readFileSync(p, "utf8"));
  fs.writeFileSync(path.join(dist, "app.css"), parts.join("\n"));
  const tokens = fs.readFileSync(path.join(ds, "tokens.css"), "utf8").replace(/url\((["']?)[^"')]*?fonts\/([^"')]+)\1\)/g, "url($1fonts/$2$1)");
  fs.writeFileSync(path.join(dist, "tokens.css"), tokens);
}

function copyAssets() {
  copy(path.join(ds, "bundle.css"), path.join(dist, "ds.css"));
  copy(path.join(ds, "bundle.js"), path.join(dist, "ds.js"));
  copyDir(path.join(ds, "fonts"), path.join(dist, "fonts"), (n) => /\.woff2?$/.test(n));
  copy(debug ? path.join(root, "node_modules", "react", "umd", "react.development.js") : path.join(src, "vendor", "react.production.min.js"), path.join(dist, "react.js"));
  copy(debug ? path.join(root, "node_modules", "react-dom", "umd", "react-dom.development.js") : path.join(src, "vendor", "react-dom.production.min.js"), path.join(dist, "react-dom.js"));
  copy(path.join(src, "index.html"), path.join(dist, "index.html"));
  copy(path.join(src, "web-shim.js"), path.join(dist, "web-shim.js"));
  copy(path.join(src, "approval.html"), path.join(dist, "approval.html"));
  copy(path.join(src, "src", "approval", "approval.css"), path.join(dist, "approval.css"));
  writeCss();
}

async function once() {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  const started = Date.now();
  await build({ ...inputOptions, output: outputOptions });
  await build({ ...approvalInput, output: approvalOutput });
  copyAssets();
  const size = fs.statSync(path.join(dist, "app.js")).size;
  const approvalSize = fs.statSync(path.join(dist, "approval.js")).size;
  console.log("renderer built in " + (Date.now() - started) + " ms, app.js " + Math.round(size / 1024) + " KB, approval.js " + Math.round(approvalSize / 1024) + " KB");
}

async function watchMode() {
  fs.mkdirSync(dist, { recursive: true });
  copyAssets();
  const watcher = watch([{ ...inputOptions, output: outputOptions }, { ...approvalInput, output: approvalOutput }]);
  watcher.on("event", (e) => {
    if (e.code === "BUNDLE_END") console.log((e.output && e.output[0] ? path.basename(e.output[0]) : "bundle") + " rebuilt in " + e.duration + " ms");
    if (e.code === "ERROR") console.error(e.error && e.error.message ? e.error.message : e.error);
    if (e.code === "BUNDLE_END" && e.result && e.result.close) e.result.close();
  });
  let timer = null;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        copyAssets();
        console.log("assets copied");
      } catch (err) {
        console.error(err.message);
      }
    }, 120);
  };
  for (const dir of ["css", "vendor"]) {
    const p = path.join(src, dir);
    if (fs.existsSync(p)) fs.watch(p, { recursive: true }, refresh);
  }
  fs.watch(path.dirname(ds), { recursive: true }, refresh);
  for (const file of [path.join(src, "index.html"), path.join(src, "approval.html"), path.join(src, "src", "approval", "approval.css"), path.join(src, "web-shim.js")]) fs.watch(file, refresh);
  console.log("watching renderer for changes");
}

if (watching) {
  watchMode().catch((err) => { console.error(err); process.exit(1); });
} else {
  once().catch((err) => { console.error(err && err.message ? err.message : err); process.exit(1); });
}
