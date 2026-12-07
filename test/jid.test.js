import test from "node:test";
import assert from "node:assert/strict";
import { buildGroupDeleteKeys, findParticipantByJids, normalizeJid, resolveJidAliases } from "../src/jid.js";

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

test("stores participant LID and PN pair from metadata", async () => {
  const stored = [];
  await findParticipantByJids(
    [{ id: "123456789@lid", phoneNumber: "919876543210@s.whatsapp.net", admin: null }],
    ["123456789@lid"],
    { async storeLIDPNMappings(items) { stored.push(...items); } }
  );
  assert.deepEqual(stored, [{ lid: "123456789@lid", pn: "919876543210@s.whatsapp.net" }]);
});

test("uses the exact original WhatsApp message key for deletion", () => {
  const messageKey = {
    remoteJid: "12345@g.us",
    fromMe: false,
    id: "MSG-1",
    participant: "123456789@lid",
    participantAlt: "919876543210@s.whatsapp.net"
  };
  const [deleteKey] = buildGroupDeleteKeys(messageKey);
  assert.deepEqual(deleteKey, messageKey);
  assert.notEqual(deleteKey, messageKey);
});

test("refuses to build a delete key without a complete message key", () => {
  assert.deepEqual(buildGroupDeleteKeys(null), []);
  assert.deepEqual(buildGroupDeleteKeys({ remoteJid: "12345@g.us" }), []);
});
