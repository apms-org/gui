"use strict";

// Drives the real app window with a real pm on a throwaway vault. By default
// it runs this folder with Electron. APM_APP=<executable> runs an installed
// app instead, which is how a release checks its installers.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { _electron } = require("playwright-core");
const { sandbox, PASSWORD } = require("../support/sandbox");

const ROOT = path.join(__dirname, "..", "..");
const INSTALLED = process.env.APM_APP || null;
const VERSION = require("../../package.json").version;

async function launch(t, box, problems) {
  const app = await _electron.launch({
    executablePath: INSTALLED || require("electron"),
    args: INSTALLED ? [] : [ROOT],
    env: box.env,
    timeout: 60000
  });
  t.after(() => app.close().catch(() => {}));
  const page = await app.firstWindow();
  await page.waitForLoadState();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (err) => problems.push(String(err)));
  page.on("console", (msg) => { if (msg.type() === "error") problems.push(msg.text()); });
  return { app, page };
}

// APM_SHOTS=<folder> keeps a picture of the window whenever a step fails.
async function step(t, page, name, fn) {
  await t.test(name, async () => {
    try {
      await fn();
    } catch (err) {
      if (process.env.APM_SHOTS) await page.screenshot({ path: path.join(process.env.APM_SHOTS, name.replace(/\W+/g, "-") + ".png") }).catch(() => {});
      throw err;
    }
  });
}

const button = (page, name) => page.getByRole("button", { name, exact: true });

test("create a vault, add an item, lock, unlock, restart", async (t) => {
  const box = sandbox(t);
  const problems = [];
  const { app, page } = await launch(t, box, problems);

  await step(t, page, "runs its own pm, at the app's version", async () => {
    const info = await page.evaluate(() => window.apm.app.info());
    assert.equal(info.version, VERSION);
    assert.equal(info.packaged, !!INSTALLED);
    assert.equal(info.engine.source, INSTALLED ? "bundled" : "dev");
    assert.equal(info.vaultPath, box.vault);
    const hello = await page.evaluate(() => window.apm.call("app.hello"));
    assert.equal(hello.version, VERSION);
  });

  await step(t, page, "the page is sandboxed", async () => {
    assert.deepEqual(await page.evaluate(() => [typeof require, typeof process]), ["undefined", "undefined"]);
    await assert.rejects(page.evaluate(() => window.apm.files.read("/etc/hosts")), /only read a file you picked|not|invalid/i);
    await assert.rejects(page.evaluate(() => window.apm.call("touchid.reply", {})), /not available/);
  });

  await step(t, page, "creates a vault", async () => {
    await page.getByText("Create a new vault").click();
    await page.getByLabel("Master password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm master password").fill(PASSWORD);
    for (let i = 0; i < 4; i++) await button(page, "Continue").click();
    await button(page, "Create vault").click();
    await page.getByText("Vault created").waitFor();
    await button(page, "Continue").click();
    await button(page, "Skip").click();
    await button(page, "Open vault").click();
    await page.getByRole("navigation", { name: "Library" }).waitFor();
    assert.ok(fs.statSync(box.vault).size > 0);
  });

  await step(t, page, "adds a login", async () => {
    await page.keyboard.press("ControlOrMeta+n");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^Login/ }).click();
    await dialog.getByLabel(/^Name/).fill("Example Mail");
    await dialog.getByLabel("Username").fill("me@example.com");
    await dialog.getByLabel(/^Password/).fill("item-password-1");
    await dialog.getByRole("button", { name: /^Save login/ }).click();
    await page.getByRole("region", { name: "Example Mail" }).waitFor();
  });

  await step(t, page, "opens every main screen", async () => {
    for (const name of ["Authenticator", "Watchtower", "History", "Trash", "Settings", "All items"]) {
      await page.locator(".side").getByRole("button", { name: new RegExp("^" + name) }).click();
      await page.waitForTimeout(150);
    }
    await page.getByRole("region", { name: "Items" }).getByText("Example Mail").waitFor();
  });

  await step(t, page, "locks, refuses a wrong password, unlocks", async () => {
    await page.keyboard.press("ControlOrMeta+l");
    const field = page.locator(".lock-form input");
    await field.fill("Wrong-Password-1!");
    await field.press("Enter");
    await page.getByText("That password isn't right.").waitFor();
    assert.equal(await page.getByText("Example Mail").count(), 0);
    await field.fill(PASSWORD);
    await field.press("Enter");
    await page.getByRole("region", { name: "Items" }).getByText("Example Mail").waitFor();
  });

  // Locked first: quitting on its own leaves the session open for the next start.
  await page.keyboard.press("ControlOrMeta+l");
  await page.locator(".lock-form input").waitFor();
  await app.close();

  const { page: next } = await launch(t, box, problems);
  await step(t, next, "a restart finds the same vault, locked", async () => {
    const field = next.locator(".lock-form input");
    await field.fill(PASSWORD);
    await field.press("Enter");
    await next.getByRole("region", { name: "Items" }).getByText("Example Mail").waitFor();
  });

  assert.deepEqual(problems, [], "errors in the page console");
});
