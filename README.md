# APM Desktop

The desktop app for [APM](https://github.com/apms-org/cli). It is a native window around the same vault engine the `pm` CLI uses, so the app and the CLI always read and write the same vault file, history and audit log.

## How it works

The app has three layers:

1. **Backend.** `pm desktop`, a hidden subcommand of the `pm` CLI. It owns everything that touches the vault: encryption, saving, history, audit, sessions, recovery, sync, AI access and the browser extension bridge on `127.0.0.1:41417`.
2. **Shell.** Electron (`electron/`). It starts `pm desktop --vault <path>` as a child process and speaks line delimited JSON with it over stdin and stdout. It also owns the window, the menu, the clipboard, file dialogs and sleep or screen lock notifications.
3. **Renderer.** The React app in `renderer/`, bundled with rolldown into `dist/`. It only talks to `window.apm`, which the preload script and `renderer/web-shim.js` provide.

The vault password never leaves the backend process. The renderer runs sandboxed with context isolation and a strict content security policy.

## Develop

This repo builds on its own. You need Node 20.19 or 22.12 or newer, Go 1.25 or newer, and git.

```sh
pnpm install
pnpm build:backend   # go build the pm binary into bin/pm
pnpm build           # bundle the renderer into dist/
pnpm start           # open the app
pnpm dev             # all three steps in one go
pnpm build:watch     # rebuild the renderer on every change
pnpm test            # shell tests (see Tests)
```

### Where the backend comes from

The app and `pm` are one product with one version: both ship from the same tag with the same number, and that number is `version` in `package.json`.

`pnpm build:backend` (a dev build) compiles `pm` from the first source it finds:

1. `APM_SRC=<path>` or `--src <path>`.
2. A `CLI` folder next to this one, as it is (uncommitted changes included).
3. Otherwise it clones the CLI (`APM_CLI_REPO`, default https://github.com/apms-org/cli.git, at `APM_CLI_REF`, default `master`) into `.cache/cli` and builds that.

`node scripts/build-backend.mjs --release` (what `pnpm dist` runs) builds from the tag `v<version>` and never from `master`. It uses `../CLI` only when that is a clean checkout sitting exactly on the tag, otherwise it shallow fetches the tag into `.cache/cli`. If the tag is not on apms-org/cli yet it stops: tag and push the CLI first. `--src` still works but prints a warning that the build is not reproducible.

Every build stamps `-X main.Version=<version>`, checks that the binary has the `desktop` command, and checks that `pm --version` reports the app's version. A mismatch fails a release build and only warns in a dev build. Without Go, a dev build keeps an existing `bin/pm`, `APM_PM_PATH` or a `pm` on your PATH and says which one the app will use; a release build stops.

### The design system

The app builds from a copy of the design system in `vendor/design-system` (tokens, themes, the component bundle, types and fonts), so a fresh clone needs nothing else. The design system itself lives in its own folder or repo. After changing it, run `pnpm ds:sync` here (with the design system next to this folder, or `APM_DESIGN_SYSTEM=<path>`), then commit `vendor/design-system`. `pnpm build` prints a note when the design system next to it has changes that were not synced.

### Web bridge

`pnpm web` builds the renderer and serves it on http://127.0.0.1:4417 with the real backend behind it, so the whole app can be driven from any browser or a headless one. By default it keeps its vault, `HOME` and `TMPDIR` in a fresh temporary folder, so it never touches your real vault. Useful flags: `--port`, `--dir` (sandbox folder), `--vault` (vault file), `--inherit-home` (use your own `HOME`). Extra test endpoints: `GET /clipboard`, `GET /state`, `POST /test/menu`, `POST /test/power`.

## Where data lives

- **Vault file.** Chosen in this order: the path saved in Settings, `APM_VAULT_PATH`, `vault.dat` next to the `pm` found on your `PATH` (where the CLI keeps it), `~/Desktop/apm/vault.dat` when it exists, then `~/.apm/vault.dat`.
- **APM data** (audit log, history snapshots, sessions, AI tokens, the extension bridge token). The same folder the CLI uses: `~/Library/Application Support/apm` on macOS.
- **App preferences** (window, saved vault path). `~/Library/Application Support/APM Desktop/config.json`.

## Which pm binary runs

The packaged app runs only the `pm` bundled inside it (`Contents/Resources/bin/pm`), so it never picks up an older `pm` from your PATH. If that file is missing the app says so. `APM_PM_PATH` overrides it, for development only. Unpackaged (`pnpm start`), the order is `APM_PM_PATH`, `bin/pm` in this folder, then `pm` on your `PATH`. `window.apm.app.info().engine` says which one is running.

### The pm command

No screen offers this since Settings, Developer was removed; the bridge calls remain. Like VS Code's `code`, the packaged macOS app can install `pm` for the terminal: a symlink at `/usr/local/bin/pm` pointing at the bundled binary, so the terminal and the app always run the same version (`window.apm.app.installCli()`, `uninstallCli()`, `cliStatus()`). It asks for an administrator password when `/usr/local/bin` is not writable, only ever replaces a symlink (never a real file), only removes a link that points into the app, and reports another `pm` that would shadow it on your PATH.

# AI Usage
Developing APM and maintaining the entire suite is not easy to do all at once. Hence, we use **25%** AI generated code (mostly UI changes and non-critical & non-cryptographical changes). However, at APM, we have some policies for using AI; listed below.
- AI is only used to develop small features and features that do not mess with vault
- AI edits must be treated with care and reviewed carefully
- AI edits must be tested thoroughly
These policies make sure we use AI responsibly and make APM better for everyone! 

## Tests

| Command | What it checks | Time |
| --- | --- | --- |
| `pnpm test` | The Electron shell and the store, with fakes | under 1s |
| `pnpm test:engine` | A real `pm`, over the same channel the app uses | about 5s |
| `pnpm test:app` | The real window: create a vault, add an item, lock, unlock, restart | about 15s |

The engine and app tests need `pnpm build:backend`, and the app test needs `pnpm build` too. Both use a throwaway home folder and vault, so they never touch your own. `APM_APP=<executable> pnpm test:app` runs the app test on an installed APM, and `APM_SHOTS=<folder>` keeps a picture of the window when a step fails.

Every push runs all three on macOS, Windows and Linux, on Blacksmith's machines (`.github/workflows/test.yml`). Set the repository variable `TEST_RUNNERS` to `github` to use GitHub's instead.

## Release

Releases of the app (apms-org/gui) and the CLI (apms-org/cli) share a number. To ship X.Y.Z:

1. Tag the CLI `vX.Y.Z` and push the tag to apms-org/cli (its own release runs from it).
2. Set `version` in `package.json` to `X.Y.Z` and commit.
3. Run the **Release** workflow by hand. It tests, builds, installs and runs the app on every system, and publishes nothing.
4. Tag the commit `vX.Y.Z` and push the tag. The same run now ends by publishing.

| System | File | Also published to |
| --- | --- | --- |
| macOS, Apple silicon and Intel | `APM-X.Y.Z-universal.dmg` | Homebrew cask `apm` in aaravmaloo/homebrew-tap |
| Windows, x64 and ARM64 | `APM-X.Y.Z-setup.exe` | WinGet, `aaravmaloo.apm` |
| Linux, x64 | `APM-X.Y.Z-linux-x86_64.AppImage`, `-amd64.deb`, `-x64.tar.gz` | AUR, `apm-desktop-bin` |

`packaging/` holds the cask, the WinGet manifests and the PKGBUILD. The release fills in the version and checksums (`scripts/render-packages.mjs`).

The release needs three repository secrets: `AUR_SSH_PRIVATE_KEY`, `TAP_GITHUB_TOKEN` and `WINGET_TOKEN`. If one is missing, a tag stops before anything is built.

The Mac app is signed without an Apple certificate and is not notarized, and the Windows installer is not signed, so both systems warn the first time.

`pnpm dist` builds the same files for the system you are on into `release/`. `pnpm local` builds only the app, for this machine, with `pm` from `../CLI`. The disk image window is drawn in `build/dmg-background.html`; run `pnpm dmg:background` after changing it.

## License

[GPL-3.0](LICENSE)
