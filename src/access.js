// Access policy for the FALCON MD WhatsApp runtime.
// Public command access is deliberately disabled.
export function parseModeCommand(input) {
  const parts = String(input ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  if (parts.length === 1 && parts[0] === "mp") return "private";
  if (parts.length === 1 && parts[0] === "ms") return "status";
  if (!["mode", "botmode", "privacy"].includes(parts[0]) || parts.length > 2) return null;
  const action = parts[1] || "status";
  return ["private", "public", "status"].includes(action) ? action : null;
}

export function isPublicCommand() {
  return false;
}

export function isOwnerChat(sock, jid) {
  const normalize = value => String(value ?? "").replace(/:[0-9]+@/, "@").trim().toLowerCase();
  const ownIds = [sock?.user?.id, sock?.user?.lid, sock?.user?.phoneNumber]
    .filter(Boolean).map(normalize);
  return ownIds.includes(normalize(jid));
}
