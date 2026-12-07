import test from "node:test";
import assert from "node:assert/strict";
import { findParticipantByJids, normalizeJid, resolveJidAliases } from "../src/jid.js";

test("normalizes device JIDs and raw phone numbers", () => {
  assert.equal(normalizeJid("919876543210:4@s.whatsapp.net"), "919876543210@s.whatsapp.net");
  assert.equal(normalizeJid("+919876543210"), "919876543210@s.whatsapp.net");
});

test("resolves a LID to its cached phone-number JID", async () => {
  const aliases = await resolveJidAliases(["123456789@lid"], {
    async getPNForLID() { return "919876543210@s.whatsapp.net"; }
  });
  assert.equal(aliases.has("123456789@lid"), true);
  assert.equal(aliases.has("919876543210@s.whatsapp.net"), true);
});

test("resolves a phone-number JID to its cached LID", async () => {
  const aliases = await resolveJidAliases(["919876543210@s.whatsapp.net"], {
    async getLIDForPN() { return "123456789@lid"; }
  });
  assert.equal(aliases.has("123456789@lid"), true);
});

test("matches a group participant when message and metadata use different JID types", async () => {
  const participant = {
    id: "919876543210@s.whatsapp.net",
    admin: null
  };
  const found = await findParticipantByJids(
    [participant],
    ["123456789@lid"],
    {
      async getPNForLID() { return "919876543210@s.whatsapp.net"; }
    }
  );
  assert.equal(found, participant);
});

test("does not match unrelated members when no LID mapping exists", async () => {
  const participants = [{ id: "919876543210@s.whatsapp.net", admin: null }];
  const found = await findParticipantByJids(participants, ["999999999@lid"], {});
  assert.equal(found, null);
});

import { buildGroupDeleteKeys } from "../src/jid.js";

test("builds a PN-addressed group delete key from participantAlt", async () => {
  const keys = await buildGroupDeleteKeys({
    remoteJid: "12345@g.us",
    fromMe: false,
    id: "MSG-1",
    participant: "123456789@lid",
    participantAlt: "919876543210@s.whatsapp.net"
  }, { id: "12345@g.us", addressingMode: "pn" }, {});
  assert.equal(keys[0].participant, "919876543210@s.whatsapp.net");
  assert.equal(keys[0].id, "MSG-1");
  assert.equal(keys[0].remoteJid, "12345@g.us");
});

test("builds a LID-addressed group delete key from participantAlt", async () => {
  const keys = await buildGroupDeleteKeys({
    remoteJid: "12345@g.us",
    fromMe: false,
    id: "MSG-2",
    participant: "919876543210@s.whatsapp.net",
    participantAlt: "123456789@lid"
  }, { id: "12345@g.us", addressingMode: "lid" }, {});
  assert.equal(keys[0].participant, "123456789@lid");
  assert.equal(keys[0].fromMe, false);
});

test("uses the cached LID-to-PN mapping when the group is PN-addressed", async () => {
  const keys = await buildGroupDeleteKeys({
    remoteJid: "12345@g.us",
    fromMe: false,
    id: "MSG-3",
    participant: "123456789@lid"
  }, { id: "12345@g.us", addressingMode: "pn" }, {
    async getPNForLID() { return "919876543210@s.whatsapp.net"; }
  });
  assert.equal(keys[0].participant, "919876543210@s.whatsapp.net");
});
