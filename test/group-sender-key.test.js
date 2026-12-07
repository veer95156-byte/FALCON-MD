import test from "node:test";
import assert from "node:assert/strict";
import { resetGroupSenderKeyMemory } from "../src/group-sender-key.js";

test("resets sender-key delivery memory only for the target group", async () => {
  const writes = [];
  const keyStore = {
    async set(value) { writes.push(value); }
  };

  assert.equal(await resetGroupSenderKeyMemory(keyStore, "12345@g.us"), true);
  assert.deepEqual(writes, [
    { "sender-key-memory": { "12345@g.us": null } }
  ]);
});

test("rejects missing key store", async () => {
  await assert.rejects(
    resetGroupSenderKeyMemory(null, "12345@g.us"),
    /key store is unavailable/
  );
});

test("rejects non-group JIDs", async () => {
  const keyStore = { async set() {} };
  await assert.rejects(
    resetGroupSenderKeyMemory(keyStore, "919876543210@s.whatsapp.net"),
    /valid WhatsApp group JID/
  );
});
