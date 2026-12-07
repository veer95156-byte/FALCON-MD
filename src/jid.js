export function normalizeJid(value) {
  let jid = String(value ?? "").trim().toLowerCase();
  if (!jid) return "";

  if (/^\+?[0-9]{8,15}$/.test(jid)) {
    jid = jid.replace(/^\+/, "") + "@s.whatsapp.net";
  }

  return jid.replace(/:\d+@/, "@");
}

function participantIds(participant) {
  return [
    participant?.id,
    participant?.phoneNumber,
    participant?.lid
  ].filter(value => typeof value === "string" && value.trim());
}

async function rememberAliases(values, lidMapping) {
  if (typeof lidMapping?.storeLIDPNMappings !== "function") return;
  const normalized = [...new Set((values || []).map(normalizeJid))];
  const lid = normalized.find(value => value.endsWith("@lid"));
  const pn = normalized.find(value => value.endsWith("@s.whatsapp.net"));
  if (!lid || !pn) return;

  try {
    await lidMapping.storeLIDPNMappings([{ lid, pn }]);
  } catch {
    // Keep processing with the identifiers provided by WhatsApp.
  }
}

export async function resolveJidAliases(values, lidMapping) {
  const aliases = new Set(
    (values || []).map(normalizeJid).filter(value => value.includes("@"))
  );
  await rememberAliases([...aliases], lidMapping);

  for (const jid of [...aliases]) {
    try {
      const alternate = jid.endsWith("@lid")
        ? await lidMapping?.getPNForLID?.(jid)
        : jid.endsWith("@s.whatsapp.net")
          ? await lidMapping?.getLIDForPN?.(jid)
          : null;
      if (typeof alternate === "string" && alternate.includes("@")) {
        aliases.add(normalizeJid(alternate));
      }
    } catch {
      // A mapping may not be available for every participant yet.
    }
  }

  return aliases;
}

export async function findParticipantByJids(participants, jids, lidMapping) {
  const wanted = await resolveJidAliases(jids, lidMapping);
  if (!wanted.size) return null;

  for (const participant of participants || []) {
    const ids = participantIds(participant);
    await rememberAliases(ids, lidMapping);
    const aliases = await resolveJidAliases(ids, lidMapping);
    if ([...aliases].some(alias => wanted.has(alias))) return participant;
  }

  return null;
}

/**
 * Deletion must use the exact WAMessageKey emitted by WhatsApp.
 * participant and participantAlt are a paired identity; do not replace
 * one with the other or rewrite the key using GroupMetadata.addressingMode.
 */
export function buildGroupDeleteKeys(messageKey) {
  if (!messageKey || typeof messageKey !== "object" ||
      typeof messageKey.remoteJid !== "string" ||
      typeof messageKey.id !== "string") return [];

  return [{ ...messageKey }];
}
