import test from "node:test";
import assert from "node:assert/strict";
import {
  parseModeCommand,
  isPublicCommand,
  isOwnerChat
} from "../src/access.js";

test("mode command supports private, public, status and aliases", () => {
  assert.equal(parseModeCommand("mode private"), "private");
  assert.equal(parseModeCommand("MODE PUBLIC"), "public");
  assert.equal(parseModeCommand("mode"), "status");
  assert.equal(parseModeCommand("botmode status"), "status");
  assert.equal(parseModeCommand("privacy public"), "public");
  assert.equal(parseModeCommand("mode admin"), null);
  assert.equal(parseModeCommand("hello"), null);
});

test("regular commands are public, but owner and moderation controls are private", () => {
  assert.equal(isPublicCommand("menu", "public"), true);
  assert.equal(isPublicCommand("hi", "public"), true);
  assert.equal(isPublicCommand("hello", "public"), true);
  assert.equal(isPublicCommand("start", "public"), true);
  assert.equal(isPublicCommand("groupmenu", "public"), true);
  assert.equal(isPublicCommand("toolsmenu", "public"), true);
  assert.equal(isPublicCommand("ownermenu", "public"), false);
  assert.equal(isPublicCommand("ping", "public"), true);
  assert.equal(isPublicCommand("features", "public"), true);
  assert.equal(isPublicCommand("welcome", "public"), true);
  assert.equal(isPublicCommand("autoreply", "public"), true);
  assert.equal(isPublicCommand("replytest hello", "public"), true);
  assert.equal(isPublicCommand("owner", "public"), false);
  assert.equal(isPublicCommand("antilink on", "public"), false);
  assert.equal(isPublicCommand("mode private", "public"), false);
  assert.equal(isPublicCommand("menu", "private"), false);
});

test("owner chat check accepts linked phone and LID identity", () => {
  const sock = { user: { id: "919999999999:12@s.whatsapp.net", lid: "123456789@lid" } };
  assert.equal(isOwnerChat(sock, "919999999999@s.whatsapp.net"), true);
  assert.equal(isOwnerChat(sock, "123456789@lid"), true);
  assert.equal(isOwnerChat(sock, "918888888888@s.whatsapp.net"), false);
});
