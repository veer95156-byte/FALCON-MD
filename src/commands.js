// Prefix-free command handlers for the local FALCON MD demo.
// These handlers are not connected to WhatsApp message events.

const notConnected =
  "This feature is not connected yet. The local demo cannot access WhatsApp.";

const commands = {
  menu: () => [
    "╭──────〔 FALCON MD 〕──────",
    "│ menu       - Show this menu",
    "│ help       - Command help",
    "│ ping       - Check response",
    "│ owner      - Owner information",
    "│ about      - Bot project status",
    "├────〔 GROUP FEATURES 〕────",
    "│ welcome    - Welcome message",
    "│ antilink   - Link moderation",
    "│ admin      - Admin commands",
    "├────〔 EXTRA FEATURES 〕─────",
    "│ sticker    - Sticker tools",
    "│ aichat     - AI chat",
    "│ autoreply  - Automatic replies",
    "╰───────────────────────────",
    "",
    "Demo only: WhatsApp connection is not configured."
  ].join("\n"),

  help: () =>
    "Type a command by itself, without a dot. Try: menu, ping, owner, or about.",

  ping: () => "Pong! FALCON MD command demo is running.",

  owner: () => "Owner information is not configured yet.",

  about: () =>
    "FALCON MD is currently a local command-system prototype. It is not connected to WhatsApp.",

  welcome: () => notConnected,
  antilink: () => notConnected,
  admin: () => notConnected,
  sticker: () => notConnected,
  aichat: () => notConnected,
  autoreply: () => notConnected
};

export function handleMessage(input) {
  const command = String(input ?? "").trim().toLowerCase();
  if (!command) return null;

  const handler = commands[command];
  return handler ? handler() : null;
}

export function getCommandNames() {
  return Object.keys(commands);
}