export function normalizeJid(value) {
  let jid = String(value ?? "").trim().toLowerCase();
  if (!jid) return "";

  // Baileys may expose a phoneNumber as digits rather than a JID.
  if (/^\+?[0-9]{8,15}$/.test(jid)) {
    jid = jid.replace(/^\+/, "") + "@s.whatsapp.net";
  }

  return jid.replace(/:\d+@/, "@");
}

function participantIds(participant) {
  return [
    participant?.id,
    participant?.jid,
    participant?.phoneNumber,
    participant?.lid
  ].filter(value => typeof value === "string" && value.trim());
}

async function cacheObservedPairs(values, lidMapping) {
  if (typeof lidMapping?.storeLIDPNMappings !== "function") return;
  const normalized = [...new Set((values || []).map(normalizeJid))];
  const lid = normalized.find(value => value.endsWith("@lid"));
  const pn = normalized.find(value => value.endsWith("@s.whatsapp.net"));
  if (!lid || !pn) return;

  try {
    await lidMapping.storeLIDPNMappings([{ lid, pn }]);
  } catch {
    // Matching still proceeds using the JIDs carried by this message/metadata.
  }
}

export async function resolveJidAliases(values, lidMapping) {
  const aliases = new Set(
    (values || []).map(normalizeJid).filter(value => value.includes("@"))
  );

  await cacheObservedPairs([...aliases], lidMapping);

  for (const jid of [...aliases]) {
    try {
      let alternate;
      if (jid.endsWith("@lid") && typeof lidMapping?.getPNForLID === "function") {
        alternate = await lidMapping.getPNForLID(jid);
      } else if (jid.endsWith("@s.whatsapp.net") &&
                 typeof lidMapping?.getLIDForPN === "function") {
        alternate = await lidMapping.getLIDForPN(jid);
      }

      if (typeof alternate === "string" && alternate.includes("@")) {
        aliases.add(normalizeJid(alternate));
      }
    } catch {
      // Mapping may not exist yet. Keep the original JID and continue.
    }
  }

  return aliases;
}

export async function findParticipantByJids(participants, jids, lidMapping) {
  const wanted = await resolveJidAliases(jids, lidMapping);
  if (!wanted.size) return null;

  for (const participant of participants || []) {
    const ids = participantIds(participant);
    await cacheObservedPairs(ids, lidMapping);
    const aliases = await resolveJidAliases(ids, lidMapping);
    if ([...aliases].some(alias => wanted.has(alias))) return participant;
  }

  return null;
}

export async function buildGroupDeleteKeys(messageKey, metadata, lidMapping) {
  const ids = [
    messageKey?.participant,
    messageKey?.participantAlt
  ].filter(value => typeof value === "string" && value.includes("@"));

  // Remember the paired JIDs as soon as both are present on the event.
  await cacheObservedPairs(ids, lidMapping);

  const aliases = await resolveJidAliases(ids, lidMapping);
  const pn = [...aliases].find(value => value.endsWith("@s.whatsapp.net"));
  const lid = [...aliases].find(value => value.endsWith("@lid"));
  const mode = String(metadata?.addressingMode || "").toLowerCase();

  let preferred = mode === "pn" ? pn : mode === "lid" ? lid : null;

  // If the group mode needs an ID not carried in the message, ask Baileys'
  // cached mapping store for the alternate ID.
  if (!preferred && mode === "pn" && lid &&
      typeof lidMapping?.getPNForLID === "function") {
    try {
      preferred = normalizeJid(await lidMapping.getPNForLID(lid));
    } catch {}
  }
  if (!preferred && mode === "lid" && pn &&
      typeof lidMapping?.getLIDForPN === "function") {
    try {
      preferred = normalizeJid(await lidMapping.getLIDForPN(pn));
    } catch {}
  }

  const ordered = [...new Set([
    preferred,
    normalizeJid(messageKey?.participant),
    normalizeJid(messageKey?.participantAlt),
    ...aliases
  ].filter(value => value && value.includes("@")))];

  // Keep the exact message key fields; only normalize the group and choose
  // the participant JID matching the group's current addressing mode.
  const keys = ordered.map(participant => ({
    ...messageKey,
    remoteJid: metadata?.id || messageKey?.remoteJid,
    participant
  }));

  if (!keys.length) {
    keys.push({
      ...messageKey,
      remoteJid: metadata?.id || messageKey?.remoteJid
    });
  }
  return keys;
}
