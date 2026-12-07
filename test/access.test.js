import test from "node:test";
import assert from "node:assert/strict";
import {
  parseModeCommand,
  isPublicCommand,
  isOwnerChat
} from "../src/access.js";

test("mode parser accepts private/public/status requests and extra spaces", () => {
  assert.equal(parseModeCommand("mode private"), "private");
  assert.equal(parseModeCommand("MODE PUBLIC"), "public");
  assert.equal(parseModeCommand("mode"), "status");
  assert.equal(parseModeCommand("botmode status"), "status");
  assert.equal(parseModeCommand("privacy public"), "public");
  assert.equal(parseModeCommand("  mode   status  "), "status");
  assert.equal(parseModeCommand("ms"), "status");
  assert.equal(parseModeCommand("mp"), "private");
  assert.equal(parseModeCommand("mode admin"), null);
  assert.equal(parseModeCommand("hello"), null);
});

test("public command execution is disabled in every mode", () => {
  assert.equal(isPublicCommand("menu", "public"), false);
  assert.equal(isPublicCommand("ping", "public"), false);
  assert.equal(isPublicCommand("welcome", "public"), false);
  assert.equal(isPublicCommand("menu", "private"), false);
});

test("owner chat check accepts linked phone and LID identity", () => {
  const sock = { user: { id: "919999999999:12@s.whatsapp.net", lid: "123456789@lid" } };
  assert.equal(isOwnerChat(sock, "919999999999@s.whatsapp.net"), true);
  assert.equal(isOwnerChat(sock, "123456789@lid"), true);
  assert.equal(isOwnerChat(sock, "918888888888@s.whatsapp.net"), false);
});
