"use strict";

// OS notifications for APM Sync sign-in requests.
//
// pm desktop sends device.pending when a new device asks to join the
// account, both live and whenever it catches up (unlock, a reconnected event
// stream), and keeps listening while the vault is locked. This posts one
// native notification per device id for the life of the app. It only ever
// shows the device's name and platform: never the approval words or anything
// from the vault. Clicking it brings the window forward; the page unlocks
// first if it has to, then opens the approval prompt for that device.

const PLATFORMS = { macos: "macOS", darwin: "macOS", windows: "Windows", win32: "Windows", linux: "Linux", android: "Android", ios: "iOS" };
const ID_RE = /^[0-9A-Za-z-]{1,64}$/;

function clean(s, max) {
  return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// The text of the notification for a pending device.
function noticeFor(device, locked) {
  const name = clean(device && device.name, 100) || "A new device";
  const label = PLATFORMS[clean(device && device.platform, 32).toLowerCase()];
  const who = label ? name + " (" + label + ")" : name;
  return {
    title: "New sign-in request",
    body: who + " wants to sync with your APM account." + (locked ? " Unlock APM to review it." : "")
  };
}

class SignInNotifier {
  // o.Notification: Electron's class. o.open(id): bring the window forward
  // and review that device. o.inView(): true while the approval prompt can
  // already be seen (window focused and the vault unlocked), so no
  // notification is needed.
  constructor(o) {
    this.Notification = o.Notification;
    this.open = o.open;
    this.inView = o.inView || (() => false);
    this.seen = new Set();
    this.shown = new Map();
  }

  supported() {
    try { return !!(this.Notification && (!this.Notification.isSupported || this.Notification.isSupported())); } catch (err) { return false; }
  }

  // data is device.pending's {device, locked}. Returns the notification
  // posted, or null.
  pending(data) {
    const device = data && data.device;
    const id = device && typeof device.id === "string" ? device.id : "";
    if (!ID_RE.test(id) || (device.status && device.status !== "pending")) return null;
    if (this.seen.has(id)) return null;
    this.seen.add(id);
    const locked = !!(data && data.locked);
    if (!locked && this.inView()) return null;
    if (!this.supported()) return null;
    const text = noticeFor(device, locked);
    const n = new this.Notification({ title: text.title, body: text.body, silent: false });
    n.on("click", () => { this.shown.delete(id); this.open(id); });
    n.on("close", () => { if (this.shown.get(id) === n) this.shown.delete(id); });
    this.shown.set(id, n);
    n.show();
    return n;
  }

  // Another device approved or denied it: the notification has nothing left
  // to offer.
  decided(data) {
    const id = data && typeof data.id === "string" ? data.id : "";
    const n = this.shown.get(id);
    if (!n) return;
    this.shown.delete(id);
    try { n.close(); } catch (err) {}
  }

  dispose() {
    for (const n of this.shown.values()) { try { n.close(); } catch (err) {} }
    this.shown.clear();
  }
}

module.exports = { SignInNotifier, noticeFor };
