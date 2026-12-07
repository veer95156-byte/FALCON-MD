import test from "node:test";
import assert from "node:assert/strict";
import { startControlPanel, createControlToken } from "../src/control-panel.js";

test("control panel requires its access token and supports live settings updates", async t => {
  const token = createControlToken();
  assert.equal(typeof token, "string");
  assert.ok(token.length >= 32);

  let settings = {
    connected: true,
    mode: "PRIVATE",
    botEnabled: true,
    menuEnabled: true,
    infoEnabled: true,
    botName: "FALCON MD",
    ownerName: ""
  };

  const server = await startControlPanel({
    token,
    port: 0,
    getSettings: () => ({ ...settings }),
    updateSettings: async patch => { settings = { ...settings, ...patch }; }
  });
  t.after(() => new Promise(resolve => server.close(resolve)));

  const address = server.address();
  const base = "http://127.0.0.1:" + address.port;

  const locked = await fetch(base + "/api/status");
  assert.equal(locked.status, 401);

  const status = await fetch(base + "/api/status", {
    headers: { Authorization: "Bearer " + token }
  });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).settings.mode, "PRIVATE");

  const saved = await fetch(base + "/api/settings", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ botEnabled: false, botName: "FALCON TEST" })
  });
  assert.equal(saved.status, 200);
  const result = await saved.json();
  assert.equal(result.settings.botEnabled, false);
  assert.equal(result.settings.botName, "FALCON TEST");
});

test("control panel rejects unsupported and invalid setting values", async t => {
  const token = createControlToken();
  const server = await startControlPanel({
    token,
    port: 0,
    getSettings: () => ({ mode: "PRIVATE" }),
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
    body: JSON.stringify({ menuEnabled: "yes" })
  });
  assert.equal(invalidBoolean.status, 400);

  const unsupported = await fetch(base + "/api/settings", {
    method: "POST",
    headers,
    body: JSON.stringify({ publicMode: true })
  });
  assert.equal(unsupported.status, 400);
});
