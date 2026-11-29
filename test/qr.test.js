"use strict";

// The design system's QR encoder (APM.qr, used by QRCode for Link a device).
// The two pinned matrices were decoded back to their text by macOS
// CoreImage's QR detector when they were recorded.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const crypto = require("node:crypto");

function loadBundle() {
  const React = { createElement() {}, useState() {}, useEffect() {}, useRef() { return {}; }, useLayoutEffect() {}, useCallback() {}, forwardRef: (f) => f, Fragment: {}, useMemo: (f) => f() };
  globalThis.window = { React };
  require(path.join(__dirname, "..", "vendor", "design-system", "bundle.js"));
  return globalThis.window.APM;
}
const APM = loadBundle();

const hash = (m) => crypto.createHash("sha256").update(m.map((r) => r.map((b) => (b ? 1 : 0)).join("")).join("\n")).digest("hex");

test("APM.qr encodes link payloads as known-good QR codes", () => {
  const A = APM;
  const short = A.qr("apm-link:1:bWF5YUBleGFtcGxlLmNvbQ:K7PM2QX9", "M");
  assert.equal(short.length, 29);
  assert.equal(hash(short), "5370f9032b004124136d39590c289f282c223de8bdc7bca9e662871ac7fa76a8");
  const long = A.qr("apm-link:1:" + Buffer.from("a.very.long.address.for.testing@subdomain.example.co.uk").toString("base64url") + ":ABCDEFGH", "M");
  assert.equal(long.length, 41);
  assert.equal(hash(long), "74ec70571f3e8cb5db52454934110f367f753a5a967c3b84120347c6c87fbf2d");
});

test("APM.qr draws finder patterns and refuses what can't fit; platform marks, initials and progress words", () => {
  const A = APM;
  const m = A.qr("x".repeat(300), "M");
  const n = m.length;
  assert.equal((n - 17) % 4, 0);
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    assert.equal(m[y][x], true);
    assert.equal(m[y + 1][x + 1], false);
    assert.equal(m[y + 3][x + 3], true);
  }
  assert.ok(A.qr("x".repeat(1000), "L").length > n);
  assert.throws(() => A.qr("x".repeat(4000), "H"), /Too long/);
  assert.deepEqual(A.platformInfo("darwin"), { icon: "brand-apple", label: "macOS" });
  assert.deepEqual(A.platformInfo("windows"), { icon: "brand-windows", label: "Windows" });
  assert.deepEqual(A.platformInfo("linux"), { icon: "brand-linux", label: "Linux" });
  assert.deepEqual(A.platformInfo("freebsd"), { icon: "monitor", label: "freebsd" });
  assert.ok(["brand-apple", "brand-windows", "brand-android", "brand-linux"].every((n) => A.icons.includes(n)));
  assert.equal(A.initials("Maya Lee"), "ML");
  assert.equal(A.initials("maya.lee@example.com"), "ML");
  assert.equal(A.initials("maya@example.com"), "M");
  assert.equal(A.syncProgressText({ phase: "pull", done: 120, total: 480 }), "Receiving 120 of 480");
  assert.equal(A.syncProgressText({ phase: "push", done: 3, total: 3 }), "Sending 3 of 3");
  assert.equal(A.syncProgressText({ phase: "pull", done: 0, total: 0 }), "Receiving changes");
  assert.deepEqual(A.platformInfo("android"), { icon: "brand-android", label: "Android" });
});
