import test from "node:test";
import assert from "node:assert/strict";
import { handleMessage, getCommandNames } from "../src/commands.js";

test("menu command lists the FALCON MD demo commands", () => {
  const result = handleMessage("menu");
  assert.match(result, /FALCON MD/);
  assert.match(result, /botname/);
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

test("unavailable features are clearly marked as disconnected", () => {
  for (const command of ["antilink", "admin", "sticker", "aichat", "autoreply"]) {
    assert.match(handleMessage(command), /not connected yet/i);
  }
  assert.match(handleMessage("welcome"), /not connected/i);
  assert.match(handleMessage("welcome"), /not sent to WhatsApp/i);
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
    welcomeMessage: "Welcome {name} to {group}!"
  });
  assert.match(result, /Welcome \{name\} to \{group\}!/);
  assert.match(result, /not sent to WhatsApp/i);
});

test("unknown and empty messages do not produce a command response", () => {
  assert.equal(handleMessage("unknown-command"), null);
  assert.equal(handleMessage("  "), null);
  assert.equal(handleMessage(null), null);
});

test("known command list includes menu and ping", () => {
  const names = getCommandNames();
  assert.ok(names.includes("menu"));
  assert.ok(names.includes("ping"));
  assert.ok(names.includes("botname"));
});