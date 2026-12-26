"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PASSWORD = "Harbor-Lantern-42!";

// A throwaway home, vault and environment for a real pm, removed after the
// test. Nothing here reads or changes the vault, sessions or Keychain of the
// person running the tests, and nothing reaches the network.
function sandbox(t) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "apm-test-")));
  // Whatever runs in the folder stops before it goes: Windows does not delete
  // a folder that a program is using.
  const running = [];
  t.after(async () => {
    for (const stop of running.reverse()) await stop();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });
  const home = path.join(dir, "home");
  const tmp = path.join(dir, "tmp");
  const vault = path.join(home, ".apm", "vault.dat");
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("APM_")) delete env[k];
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    APPDATA: path.join(home, "AppData", "Roaming"),
    LOCALAPPDATA: path.join(home, "AppData", "Local"),
    XDG_CONFIG_HOME: path.join(home, ".config"),
    XDG_CACHE_HOME: path.join(home, ".cache"),
    XDG_DATA_HOME: path.join(home, ".local", "share"),
    TMPDIR: tmp,
    TMP: tmp,
    TEMP: tmp,
    APM_VAULT_PATH: vault,
    APM_USER_DATA_DIR: path.join(dir, "app"),
    APM_DESKTOP_NO_TOUCHID: "1",
    APM_ICONS_OFFLINE: "1",
    APM_AUTH_URL: "http://127.0.0.1:9",
    APM_SYNC_URL: "http://127.0.0.1:9",
    // Away from 41417, which the APM already running here may hold.
    APM_BRIDGE_PORT: String(42000 + Math.floor(Math.random() * 20000))
  });
  for (const p of [tmp, path.dirname(vault), env.APPDATA, env.LOCALAPPDATA, env.XDG_CONFIG_HOME, env.APM_USER_DATA_DIR]) fs.mkdirSync(p, { recursive: true });
  return { dir, env, vault, stopLater: (stop) => running.push(stop) };
}

module.exports = { sandbox, PASSWORD };
