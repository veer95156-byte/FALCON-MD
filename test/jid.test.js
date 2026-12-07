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
