import test from "node:test";
import assert from "node:assert/strict";
import { handleMessage, getCommandNames } from "../src/commands.js";

test("menu command lists the FALCON MD demo commands", () => {
  const result = handleMessage("menu");
  assert.match(result, /FALCON MD/);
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

test("feature placeholders do not claim to be connected", () => {
  for (const command of ["welcome", "antilink", "admin", "sticker", "aichat", "autoreply"]) {
    assert.match(handleMessage(command), /not connected yet/i);
  }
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
});
