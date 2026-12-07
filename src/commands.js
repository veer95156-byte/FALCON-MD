// Prefix-free command handlers for the local FALCON MD demo.
// These handlers are not connected to WhatsApp message events.

const featureLabels = {
  welcome: "Group Welcome",
  antilink: "Anti-Link",
  admin: "Admin Commands",
  sticker: "Sticker Tools",
  aichat: "AI Chat",
  autoreply: "Auto Reply"
};

function featurePreview(feature, settings = {}) {
  const enabled = settings?.features?.[feature] === true;
  return `${featureLabels[feature]} preview is ${enabled ? "ON" : "OFF"}. This is a browser-only setting; no WhatsApp action is connected.`;
}

const commands = {
  menu: () => [
    "╭──────〔 FALCON MD 〕──────",
    "│ menu       - Show this menu",
    "│ help       - Command help",
    "│ ping       - Check response",
    "│ botname    - Show configured bot name",
    "│ owner      - Owner information",
    "│ about      - Bot project status",
    "│ features   - Show local feature settings",
    "├────〔 GROUP FEATURES 〕────",
    "│ welcome    - Welcome message preview",
    "│ antilink   - Link moderation preview",
    "│ admin      - Admin commands preview",
    "├────〔 EXTRA FEATURES 〕─────",
    "│ sticker    - Sticker tools preview",
    "│ aichat     - AI chat preview",
    "│ autoreply  - Auto reply preview",
    "╰───────────────────────────",
    "",
    "Demo only: WhatsApp connection is not configured."
  ].join("\n"),

  help: () =>
    "Type a command by itself, without a dot. Try: menu, ping, botname, owner, about, or features.",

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

  features: settings => [
    "FALCON MD — LOCAL FEATURE SETTINGS",
    ...Object.entries(featureLabels).map(([key, label]) =>
      `${label}: ${settings?.features?.[key] === true ? "ON" : "OFF"}`
    ),
    "",
    "These are dashboard previews only; no WhatsApp actions are connected."
  ].join("\n"),

  welcome: settings => {
    const template = settings?.welcomeMessage?.trim();
    const state = settings?.features?.welcome === true ? "ON" : "OFF";
    return template
      ? `Group Welcome preview is ${state}:\n${template}\n\nPreview only. This message is not sent to WhatsApp.`
      : `Group Welcome preview is ${state}. Set a welcome template in Owner & Bot Settings. This message is not sent to WhatsApp.`;
  },

  antilink: settings => featurePreview("antilink", settings),
  admin: settings => featurePreview("admin", settings),
  sticker: settings => featurePreview("sticker", settings),
  aichat: settings => featurePreview("aichat", settings),
  autoreply: settings => featurePreview("autoreply", settings)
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