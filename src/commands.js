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
    "│ botname    - Show configured bot name",
    "│ owner      - Owner information",
    "│ about      - Bot project status",
    "├────〔 GROUP FEATURES 〕────",
    "│ welcome    - Welcome message preview",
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
    "Type a command by itself, without a dot. Try: menu, ping, botname, owner, or about.",

  ping: () => "Pong! FALCON MD command demo is running.",

  botname: settings =>
    `Bot name: ${settings?.botName?.trim() || "FALCON MD"} (browser-local setting only).`,

  owner: settings =>
    settings?.ownerName?.trim()
      ? `Owner: ${settings.ownerName.trim()} (browser-local setting only).`
      : "Owner information is not configured. Add it in Owner & Bot Settings.",

  about: settings => {
    const name = settings?.botName?.trim() || "FALCON MD";
    return `${name} is currently a local command-system prototype. It is not connected to WhatsApp.`;
  },

  welcome: settings => {
    const template = settings?.welcomeMessage?.trim();
    return template
      ? `Saved welcome template (preview only):\n${template}\n\nThis message is not sent to WhatsApp.`
      : "Set a welcome template in Owner & Bot Settings. Preview only; this message is not sent to WhatsApp because WhatsApp is not connected.";
  },

  antilink: () => notConnected,
  admin: () => notConnected,
  sticker: () => notConnected,
  aichat: () => notConnected,
  autoreply: () => notConnected
};

export function handleMessage(input, settings = {}) {
  const command = String(input ?? "").trim().toLowerCase();
  if (!command) return null;

  const handler = commands[command];
  return handler ? handler(settings) : null;
}

export function getCommandNames() {
  return Object.keys(commands);
}