// Access policy for the FALCON MD WhatsApp runtime.
const PUBLIC_COMMANDS = new Set([
  "menu", "hi", "hii", "hey", "hello", "start", "mainmenu", "groupmenu", "toolsmenu",
  "help", "ping", "about", "botname", "features",
  "welcome", "admin", "sticker", "aichat", "autoreply", "replytest"
]);

export function parseModeCommand(input) {
  const parts = String(input ?? "").trim().toLowerCase().split(" ").filter(Boolean);
  if (!parts.length || !["mode", "botmode", "privacy"].includes(parts[0]) || parts.length > 2) return null;
  const action = parts[1] || "status";
  return ["private", "public", "status"].includes(action) ? action : null;
}

export function isPublicCommand(input, mode) {
  if (mode !== "public") return false;
  const command = String(input ?? "").trim().toLowerCase().split(" ").filter(Boolean)[0];
  return PUBLIC_COMMANDS.has(command);
}

export function isOwnerChat(sock, jid) {
  const normalize = value => String(value ?? "").replace(/:[0-9]+@/, "@").trim().toLowerCase();
  const ownIds = [sock?.user?.id, sock?.user?.lid, sock?.user?.phoneNumber]
    .filter(Boolean).map(normalize);
  return ownIds.includes(normalize(jid));
}
