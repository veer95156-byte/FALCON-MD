import test from "node:test";
import assert from "node:assert/strict";
import { handleMessage, getCommandNames } from "../src/commands.js";

test("menu command lists the FALCON MD demo commands", () => {
  const result = handleMessage("menu");
  assert.match(result, /FALCON MD/);
  assert.match(result, /features/);
  assert.match(result, /welcome/);
  assert.match(result, /antilink/);
  assert.match(result, /autoreply/);
});

test("commands are case-insensitive and ignore surrounding spaces", () => {
  assert.match(handleMessage("  PING  "), /Pong!/);
});

test("help explains prefix-free command use", () => {
  assert.match(handleMessage("help"), /without a dot/i);
});

test("botname command reads the configured local bot name", () => {
  assert.match(handleMessage("BOTNAME", { botName: "PRADEEP KMT" }), /PRADEEP KMT/);
  assert.match(handleMessage("botname"), /FALCON MD/);
});

test("features command lists six browser-local feature settings", () => {
  const result = handleMessage("features", { features: { welcome: true, aichat: true } });
  assert.match(result, /Group Welcome: ON/);
  assert.match(result, /AI Chat: ON/);
  assert.match(result, /Anti-Link: OFF/);
  assert.match(result, /browser-only/i);
});

test("feature commands reflect local preview switches only", () => {
  assert.match(handleMessage("antilink", { features: { antilink: true } }), /preview is ON/i);
  assert.match(handleMessage("admin", { features: { admin: false } }), /preview is OFF/i);
  assert.match(handleMessage("sticker"), /preview is OFF/i);
  assert.match(handleMessage("aichat", { features: { aichat: true } }), /no WhatsApp action/i);
  assert.match(handleMessage("autoreply"), /browser-only setting/i);
});

test("owner command uses the local owner setting", () => {
  assert.match(handleMessage("owner", { ownerName: "Demo Owner" }), /Demo Owner/);
  assert.match(handleMessage("owner"), /not configured/i);
});

test("about command uses the configured bot display name", () => {
  assert.match(handleMessage("about", { botName: "Falcon Test" }), /Falcon Test/);
});

test("welcome command previews a configured template without sending it", () => {
  const result = handleMessage("welcome", {
    welcomeMessage: "Welcome {name} to {group}!",
    features: { welcome: true }
  });
  assert.match(result, /preview is ON/i);
  assert.match(result, /Welcome \{name\} to \{group\}!/);
  assert.match(result, /not sent to WhatsApp/i);
});

test("unknown and empty messages do not produce a command response", () => {
  assert.equal(handleMessage("unknown-command"), null);
  assert.equal(handleMessage("  "), null);
  assert.equal(handleMessage(null), null);
});

test("known command list includes menu, ping, botname and features", () => {
  const names = getCommandNames();
  assert.ok(names.includes("menu"));
  assert.ok(names.includes("ping"));
  assert.ok(names.includes("botname"));
  assert.ok(names.includes("features"));
});
