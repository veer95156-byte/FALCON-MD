// Access policy for the FALCON MD WhatsApp runtime.
const PUBLIC_COMMANDS = new Set([
  "menu",
  "help",
  "ping",
  "about",
  "botname",
  "features"
]);

export function parseModeCommand(input) {
  const match = String(input ?? "").trim().match(/^(?:mode|botmode|privacy)(?:\\s+(private|public|status))?$/i);
  return match ? (match[1] || "status").toLowerCase() : null;
}

export function isPublicCommand(input, mode) {
  if (mode !== "public") return false;
  const command = String(input ?? "").trim().toLowerCase().split(/\\s+/)[0];
  return PUBLIC_COMMANDS.has(command);
}

export function isOwnerChat(sock, jid) {
  const normalize = value => String(value ?? "")
    .replace(/:\\d+@/, "@")
    .trim()
    .toLowerCase();

  const ownIds = [
    sock?.user?.id,
    sock?.user?.lid,
    sock?.user?.phoneNumber
  ].filter(Boolean).map(normalize);

  return ownIds.includes(normalize(jid));
}
