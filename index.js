// FALCON MD - prefix-free command parser prototype.
// This is a local command-logic demo; it is not connected to WhatsApp.
const featureStatus = "Ye feature abhi demo menu mein hai; WhatsApp connection ke baad configure hoga.";

const commands = {
  menu: () => [
    "╭────〔 FALCON MD 〕────",
    "│ menu       - Show commands",
    "│ help       - Help information",
    "│ ping       - Check bot response",
    "│ owner      - Owner information",
    "│ welcome    - Group welcome feature",
    "│ antilink   - Group link control",
    "│ sticker    - Sticker feature",
    "│ admin      - Group admin commands",
    "│ aichat     - AI chat feature",
    "│ autoreply  - Automatic replies",
    "╰──────────────────────"
  ].join("\n"),
  help: () => "FALCON MD: type menu, ping, owner, welcome, antilink, sticker, admin, aichat, or autoreply.",
  ping: () => "Pong! FALCON MD command parser is running.",
  owner: () => "Owner details have not been configured.",
  welcome: () => featureStatus,
  antilink: () => featureStatus,
  sticker: () => featureStatus,
  admin: () => featureStatus,
  aichat: () => featureStatus,
  autoreply: () => featureStatus
};

export function handleMessage(input) {
  const text = String(input ?? "").trim().toLowerCase();
  if (!text) return null;
  const handler = commands[text];
  return handler ? handler() : null;
}

// Run a simple browser-free test with: npm start -- menu
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const sample = process.argv.slice(2).join(" ");
  console.log(handleMessage(sample) ?? "Unknown command. Type menu.");
}