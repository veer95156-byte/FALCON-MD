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

export async function resolveJidAliases(values, lidMapping) {
  const aliases = new Set(
    (values || []).map(normalizeJid).filter(value => value.includes("@"))
  );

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
    const aliases = await resolveJidAliases(participantIds(participant), lidMapping);
    if ([...aliases].some(alias => wanted.has(alias))) return participant;
  }

  return null;
}
