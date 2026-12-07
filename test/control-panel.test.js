import test from "node:test";
import assert from "node:assert/strict";
import { startControlPanel, createControlToken, loadOrCreateControlToken } from "../src/control-panel.js";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("control panel requires its access token and saves the two requested group features", async t => {
  const token = createControlToken();
  assert.equal(typeof token, "string");
  assert.ok(token.length >= 32);

  let settings = {
    connected: true,
    antiLinkEnabled: false,
    welcomeEnabled: false,
    welcomeMessage: "Welcome {name} to {group}!"
  };

  const server = await startControlPanel({
    token,
    port: 0,
    getSettings: () => ({ ...settings }),
    updateSettings: async patch => { settings = { ...settings, ...patch }; }
  });
  t.after(() => new Promise(resolve => server.close(resolve)));

  const base = "http://127.0.0.1:" + server.address().port;

  const locked = await fetch(base + "/api/status");
  assert.equal(locked.status, 401);

  const status = await fetch(base + "/api/status", {
    headers: { Authorization: "Bearer " + token }
  });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).settings.connected, true);

  const saved = await fetch(base + "/api/settings", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      antiLinkEnabled: true,
      welcomeEnabled: true,
      welcomeMessage: "Hello {name}, welcome to {group}!"
    })
  });
  assert.equal(saved.status, 200);
  const result = await saved.json();
  assert.equal(result.settings.antiLinkEnabled, true);
  assert.equal(result.settings.welcomeEnabled, true);
  assert.equal(result.settings.welcomeMessage, "Hello {name}, welcome to {group}!");
});

test("control panel rejects unsupported settings and invalid values", async t => {
  const token = createControlToken();
  const server = await startControlPanel({
    token,
    port: 0,
    getSettings: () => ({ connected: false }),
    updateSettings: async () => {}
  });
  t.after(() => new Promise(resolve => server.close(resolve)));

  const base = "http://127.0.0.1:" + server.address().port;
  const headers = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json"
  };

  const invalidBoolean = await fetch(base + "/api/settings", {
    method: "POST",
    headers,
    body: JSON.stringify({ antiLinkEnabled: "yes" })
  });
  assert.equal(invalidBoolean.status, 400);

  const tooLong = await fetch(base + "/api/settings", {
    method: "POST",
    headers,
    body: JSON.stringify({ welcomeMessage: "x".repeat(501) })
  });
  assert.equal(tooLong.status, 400);

  const unsupported = await fetch(base + "/api/settings", {
    method: "POST",
    headers,
    body: JSON.stringify({ publicMode: true })
  });
  assert.equal(unsupported.status, 400);
});


test("dashboard access code stays the same after restarting the bot", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-control-"));
  const tokenFile = path.join(directory, "control-panel-token");
  try {
    const first = await loadOrCreateControlToken(tokenFile);
    const second = await loadOrCreateControlToken(tokenFile);
    const stored = (await readFile(tokenFile, "utf8")).trim();
    assert.equal(first.length, 32);
    assert.equal(second, first);
    assert.equal(stored, first);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("inactive member endpoints are authenticated and limit batches to ten", async t => {
  const token = createControlToken();
  let warned = 0;
  let removed = 0;
  const groupJid = "120363000000000000@g.us";
  const server = await startControlPanel({
    token,
    port: 0,
    getSettings: () => ({ connected: true }),
    updateSettings: async () => {},
    getInactiveGroups: async () => [{ jid: groupJid, subject: "Test Group", memberCount: 20 }],
    getInactiveMembers: async jid => [{ jid: "919000000001@s.whatsapp.net", warnedAt: null }],
    warnInactiveMembers: async (jid, members) => { warned = members.length; return { warned }; },
    removeInactiveMembers: async (jid, members) => { removed = members.length; return { results: members.map(memberJid => ({ jid: memberJid, success: true })) }; }
  });
  t.after(() => new Promise(resolve => server.close(resolve)));

  const base = "http://127.0.0.1:" + server.address().port;
  const unauthorized = await fetch(base + "/api/inactivity/groups");
  assert.equal(unauthorized.status, 401);

  const headers = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json"
  };
  const groups = await fetch(base + "/api/inactivity/groups", { headers });
  assert.equal(groups.status, 200);
  assert.equal((await groups.json()).groups[0].jid, groupJid);

  const tooMany = await fetch(base + "/api/inactivity/warn", {
    method: "POST",
    headers,
    body: JSON.stringify({
      groupJid,
      participantJids: Array.from({ length: 11 }, (_, index) => `9190000000${String(index).padStart(2, "0")}@s.whatsapp.net`)
    })
  });
  assert.equal(tooMany.status, 400);
  assert.equal(warned, 0);

  const member = "919000000001@s.whatsapp.net";
  const warning = await fetch(base + "/api/inactivity/warn", {
    method: "POST",
    headers,
    body: JSON.stringify({ groupJid, participantJids: [member] })
  });
  assert.equal(warning.status, 200);
  assert.equal((await warning.json()).warned, 1);
  assert.equal(warned, 1);

  const removal = await fetch(base + "/api/inactivity/remove", {
    method: "POST",
    headers,
    body: JSON.stringify({ groupJid, participantJids: [member] })
  });
  assert.equal(removal.status, 200);
  assert.equal((await removal.json()).results[0].success, true);
  assert.equal(removed, 1);
});
