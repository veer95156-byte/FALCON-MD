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

export function matchAutoReply(message, rules = []) {
  const text = String(message ?? "").trim().toLocaleLowerCase();
  if (!text || !Array.isArray(rules)) return null;

  const rule = rules.find(item =>
    item
    && typeof item.trigger === "string"
    && item.trigger.trim()
    && text.includes(item.trigger.trim().toLocaleLowerCase())
    && typeof item.reply === "string"
    && item.reply.trim()
  );

  return rule ? rule.reply : null;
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
    "│ autoreply  - Manage local auto-reply rules",
    "│ replytest  - Test a sample message against rules",
    "╰───────────────────────────",
    "",
    "Demo only: WhatsApp connection is not configured."
  ].join("\n"),

  help: () =>
    "Type a command by itself, without a dot. Try: menu, ping, botname, owner, about, features, autoreply, or replytest hello.",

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

  autoreply: settings => {
    const rules = Array.isArray(settings?.autoReplyRules) ? settings.autoReplyRules : [];
    const state = settings?.features?.autoreply === true ? "ON" : "OFF";
    const lines = rules.length
      ? rules.map((rule, index) => `${index + 1}. When message contains "${rule.trigger}" → "${rule.reply}"`)
      : ["No custom rules saved yet. Add them in the Auto Reply Rules panel."];
    return [
      `Auto Reply preview is ${state}.`,
      `Saved local rules: ${rules.length}`,
      ...lines,
      "",
      "Browser demo only. Replies are not sent to WhatsApp."
    ].join("\n");
  },

  replytest: (settings, sampleMessage) => {
    if (!sampleMessage.trim()) {
      return "Usage: replytest <sample message>. This tests saved rules in the browser only.";
    }
    const reply = matchAutoReply(sampleMessage, settings?.autoReplyRules);
    return reply
      ? `Sample message: ${sampleMessage}\nMatched local reply: ${reply}\n\nPreview only. Nothing was sent to WhatsApp.`
      : `No saved rule matched: ${sampleMessage}\nAdd a matching trigger in the Auto Reply Rules panel.`;
  },

  antilink: settings => featurePreview("antilink", settings),
  admin: settings => featurePreview("admin", settings),
  sticker: settings => featurePreview("sticker", settings),
  aichat: settings => featurePreview("aichat", settings)
};

export function handleMessage(input, settings = {}) {
  const parts = String(input ?? "").trim().toLowerCase().split(/\s+/);
  const command = parts.shift();
  if (!command) return null;

  const handler = commands[command];
  return handler ? handler(settings, parts.join(" ")) : null;
}

export function getCommandNames() {
  return [...Object.keys(commands), "autoreply"];
}