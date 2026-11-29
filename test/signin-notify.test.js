"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { SignInNotifier, noticeFor } = require("../electron/signin-notify");

function fakeNotification() {
  const made = [];
  class N extends EventEmitter {
    constructor(o) { super(); this.o = o; this.shown = false; this.closed = false; made.push(this); }
    show() { this.shown = true; }
    close() { this.closed = true; this.emit("close"); }
    static isSupported() { return true; }
  }
  return { N, made };
}

const pixel = { id: "3f2a9c1e-0000-4000-8000-000000000001", name: "Pixel 9", platform: "android", status: "pending", words: ["ember", "falcon", "maple", "orbit"] };

test("one notification per device, with the name and platform only", () => {
  const { N, made } = fakeNotification();
  const opened = [];
  const s = new SignInNotifier({ Notification: N, open: (id) => opened.push(id) });
  assert.ok(s.pending({ device: pixel, locked: false }));
  assert.equal(s.pending({ device: pixel, locked: false }), null);
  assert.equal(made.length, 1);
  assert.equal(made[0].o.title, "New sign-in request");
  assert.equal(made[0].o.body, "Pixel 9 (Android) wants to sync with your APM account.");
  assert.doesNotMatch(JSON.stringify(made[0].o), /ember|falcon|maple|orbit/);
  made[0].emit("click");
  assert.deepEqual(opened, [pixel.id]);
});

test("locked, it says to unlock", () => {
  const { N, made } = fakeNotification();
  const s = new SignInNotifier({ Notification: N, open: () => {} });
  s.pending({ device: pixel, locked: true });
  assert.equal(made[0].o.body, "Pixel 9 (Android) wants to sync with your APM account. Unlock APM to review it.");
});

test("no notification while the prompt is already on screen; a decided request closes it", () => {
  const { N, made } = fakeNotification();
  let inView = true;
  const s = new SignInNotifier({ Notification: N, open: () => {}, inView: () => inView });
  assert.equal(s.pending({ device: pixel, locked: false }), null);
  inView = false;
  const other = Object.assign({}, pixel, { id: "3f2a9c1e-0000-4000-8000-000000000002" });
  s.pending({ device: other, locked: false });
  assert.equal(made.length, 1);
  s.decided({ id: other.id, status: "approved" });
  assert.equal(made[0].closed, true);
});

test("bad input is ignored", () => {
  const { N, made } = fakeNotification();
  const s = new SignInNotifier({ Notification: N, open: () => {} });
  assert.equal(s.pending(null), null);
  assert.equal(s.pending({ device: { id: "../x", name: "x" } }), null);
  assert.equal(s.pending({ device: Object.assign({}, pixel, { status: "approved" }) }), null);
  assert.equal(made.length, 0);
  assert.equal(noticeFor({ name: "a\nb", platform: "nope" }, false).body, "a b wants to sync with your APM account.");
});
