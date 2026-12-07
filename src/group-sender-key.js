/**
 * Work around stale Baileys group sender-key delivery memory.
 *
 * Baileys stores which participant devices have already received a group's
 * sender key. In some linked-device cases that memory becomes stale and
 * recipients see "Waiting for this message". Clearing only this group's
 * memory makes the next outbound group protocol message redistribute keys.
 *
 * This uses an internal Baileys key-store namespace, so keep it isolated here.
 */
export async function resetGroupSenderKeyMemory(keyStore, groupJid) {
  if (!keyStore || typeof keyStore.set !== "function") {
    throw new TypeError("Baileys Signal key store is unavailable.");
  }
  if (typeof groupJid !== "string" || !groupJid.endsWith("@g.us")) {
    throw new TypeError("A valid WhatsApp group JID is required.");
  }

  await keyStore.set({
    "sender-key-memory": {
      [groupJid]: null
    }
  });

  return true;
}
