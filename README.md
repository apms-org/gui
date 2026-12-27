<p align="center">
  <a href="https://apmwebsite.vercel.app"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/media/logo-dark.png"><img alt="APM" src=".github/media/logo-light.png" width="140"></picture></a>
</p>

<h1 align="center">APM Desktop<br><sub>The open source password manager, as an app for Mac, Windows and Linux.</sub></h1>

<p align="center">
  <a href="https://github.com/apms-org/gui/releases/latest"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/media/download-dark.png"><img alt="Download APM" src=".github/media/download-light.png" height="44"></picture></a>
</p>

<p align="center">
  <a href="https://apmwebsite.vercel.app"><b>Website</b></a> &nbsp;·&nbsp; <a href="https://apmwebsite.vercel.app/docs/desktop"><b>Docs</b></a> &nbsp;·&nbsp; <a href="https://github.com/apms-org/cli"><b>pm</b></a> &nbsp;·&nbsp; <a href="https://github.com/apms-org/extension"><b>Extension</b></a>
</p>

Your passwords, codes, keys and files live in one encrypted file on your computer. No account is needed. The app and the [`pm`](https://github.com/apms-org/cli) command line open the same vault, so a change in one shows up in the other.

https://github.com/user-attachments/assets/69e409b7-6893-4d08-8b78-12fcdae7eb4f

## Features

<table>
<tr>
<td width="50%" align="center" valign="top">
<h3>Find anything</h3>
<p>Press <kbd>⌘</kbd> <kbd>K</kbd> to jump to any item, action or setting.</p>
<a href=".github/media/search.webp"><img alt="The command menu finding the Stripe login" src=".github/media/search.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>Everything in one place</h3>
<p>Password, one-time code, passkeys and notes.</p>
<a href=".github/media/item.webp"><img alt="A Figma login with its password hidden and a live one-time code" src=".github/media/item.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Every kind of secret</h3>
<p>Logins, cards, API keys, IDs and more.</p>
<a href=".github/media/types.webp"><img alt="The New item window with its item types" src=".github/media/types.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>Generate</h3>
<p>Passwords, passphrases and PINs.</p>
<a href=".github/media/generator.webp"><img alt="The password generator open inside a new login" src=".github/media/generator.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Authenticator</h3>
<p>Live one-time codes for all your logins.</p>
<a href=".github/media/authenticator.webp"><img alt="The Authenticator page with eight codes" src=".github/media/authenticator.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>Vault for files</h3>
<p>Photos, videos, audio and documents, encrypted.</p>
<a href=".github/media/files.webp"><img alt="The Vault page with photos, a video and a PDF" src=".github/media/files.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Watchtower</h3>
<p>A score from 0 to 100, and what to fix first.</p>
<a href=".github/media/watchtower.webp"><img alt="Watchtower showing a score of 82 and the items to fix" src=".github/media/watchtower.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>Trust scores</h3>
<p>Every item ranked by risk, with the reason.</p>
<a href=".github/media/trust.webp"><img alt="The Trust tab with a score and risk for each item" src=".github/media/trust.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Import with a review</h3>
<p>From 1Password, Bitwarden, KeePass and CSV.</p>
<a href=".github/media/import.webp"><img alt="The import review for a Bitwarden export" src=".github/media/import.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>History and undo</h3>
<p>Every save is signed. <kbd>⌘</kbd> <kbd>Z</kbd> takes back the last one.</p>
<a href=".github/media/history.webp"><img alt="The History page with signed commits" src=".github/media/history.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Sync, if you want it</h3>
<p>End-to-end encrypted, and off by default.</p>
<a href=".github/media/sync.webp"><img alt="A new device asking to sync, with four words to compare" src=".github/media/sync.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>AI assistants</h3>
<p>They can ask. You approve every change.</p>
<a href=".github/media/ai.webp"><img alt="The MCP settings page with setup steps for Claude Code" src=".github/media/ai.webp" width="100%"></a>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<h3>Pick your encryption</h3>
<p>From a fast unlock to the hardest to crack.</p>
<a href=".github/media/encryption.webp"><img alt="Choosing an encryption level during setup" src=".github/media/encryption.webp" width="100%"></a>
</td>
<td width="50%" align="center" valign="top">
<h3>A way back in</h3>
<p>Set up recovery for a forgotten password.</p>
<a href=".github/media/recovery.webp"><img alt="Setting up recovery with an email and a recovery key" src=".github/media/recovery.webp" width="100%"></a>
</td>
</tr>
</table>

<p align="center"><sub>Real screens with a demo vault.</sub></p>

Also here: over 25 **item types**, **Touch ID** on Mac, **auto-lock** when idle or asleep, **spaces** to keep work and personal apart, **light and dark** with ten themes or your own, and filling in the browser with the [Chrome extension](https://github.com/apms-org/extension).

## Install

### macOS

```sh
brew install --cask aaravmaloo/tap/apm
```

Or open the `.dmg` from the [latest release](https://github.com/apms-org/gui/releases/latest) and drag APM onto Applications. It runs on Apple silicon and Intel.

APM is not notarized by Apple, so macOS blocks the first launch. Open **System Settings → Privacy & Security** and choose **Open Anyway**.

### Windows

Download the `setup.exe` from the [latest release](https://github.com/apms-org/gui/releases/latest) and open it. It runs on x64 and ARM64 and does not need an administrator.

The installer is not code-signed. If you see **Windows protected your PC**, choose **More info**, then **Run anyway**.

### Linux

On Debian and Ubuntu, add the [APM repository](https://github.com/apms-org/apt) once, then install the app:

```sh
sudo apt install -y curl
sudo install -d /etc/apt/keyrings
sudo curl -fsSL https://github.com/apms-org/apt/releases/download/stable/apm.asc -o /etc/apt/keyrings/apm.asc
echo "deb [signed-by=/etc/apt/keyrings/apm.asc] https://github.com/apms-org/apt/releases/download/stable ./" | sudo tee /etc/apt/sources.list.d/apm.list
sudo apt update
sudo apt install apm-desktop
```

On Arch Linux, from the [AUR](https://aur.archlinux.org/packages/apm-desktop-bin):

```sh
yay -S apm-desktop-bin
```

For other systems, get the file from the [latest release](https://github.com/apms-org/gui/releases/latest). All of them are for x64.

| System | File |
|---|---|
| Debian, Ubuntu, without the repository | `.deb`, then `sudo apt install ./APM-*-linux-amd64.deb` |
| Any other | `.AppImage`, or the `.tar.gz` |

Every release has a `SHA256SUMS` file to check your download against. More in [Install the desktop app](https://apmwebsite.vercel.app/docs/desktop/install).

## Shortcuts

On Windows and Linux, press <kbd>Ctrl</kbd> for <kbd>⌘</kbd>.

| Keys | What it does |
|---|---|
| <kbd>⌘</kbd> <kbd>K</kbd> | Find any item, action or setting |
| <kbd>⌘</kbd> <kbd>N</kbd> | New item |
| <kbd>⌘</kbd> <kbd>G</kbd> | Password generator |
| <kbd>⌘</kbd> <kbd>Z</kbd> | Undo the last change |
| <kbd>⌘</kbd> <kbd>L</kbd> | Lock the vault |
| <kbd>⌘</kbd> <kbd>/</kbd> | See the other shortcuts |

## Security

- Keys are derived from your master password with Argon2id. The vault is encrypted with AES-256-GCM or XChaCha20-Poly1305.
- All encryption happens in a separate engine process, the same one `pm` uses. The window is sandboxed and never opens the vault file.
- Locking wipes the key from memory.
- With sync on, the server only ever stores encrypted data. Your master password never leaves your device.
- An AI assistant can't change anything until you approve it.

APM can't reset your master password, so set up recovery when you create your vault.

## Build it yourself

You need Node 20.19 or 22.12 or newer, Go 1.25 or newer, pnpm and git.

```sh
git clone https://github.com/apms-org/gui.git
cd gui
pnpm install
pnpm build:backend
pnpm build
pnpm start
```

How the app is put together, the tests and the release steps are in [CONTRIBUTING.md](CONTRIBUTING.md).

<details>
<summary><b>AI usage policy</b></summary>

Developing APM and maintaining the entire suite is not easy to do all at once. Hence, we use **25%** AI generated code (mostly UI changes and non-critical & non-cryptographical changes). However, at APM, we have some policies for using AI; listed below.
- AI is only used to develop small features and features that do not mess with vault
- AI edits must be treated with care and reviewed carefully
- AI edits must be tested thoroughly
These policies make sure we use AI responsibly and make APM better for everyone!

</details>

## License

[GPL-3.0](LICENSE) © Aarav Maloo
