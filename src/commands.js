// Prefix-free command handlers shared by the local demo and WhatsApp runtime.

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

export function getAutoReplyResult(message, settings = {}) {
  const text = String(message ?? "").trim();
  if (!text || settings?.features?.autoreply !== true) return null;

  const matchedReply = matchAutoReply(text, settings.autoReplyRules);
  if (matchedReply) return { reply: matchedReply, source: "rule" };

  const defaultReply = settings?.autoReplyAll === true
    ? String(settings?.autoReplyDefault ?? "").trim()
    : "";

  return defaultReply ? { reply: defaultReply, source: "default" } : null;
}

function premiumMenu(settings = {}) {
  const mode = settings?.botMode || "PRIVATE";
  return [
    "╔════════════════════════════╗",
    "║       ✦ FALCON MD ✦        ║",
    "║      PREMIUM CONTROL       ║",
    "╚════════════════════════════╝",
    "",
    "       ⚡ YOUR WHATSAPP BOT",
    "       🔰 MODE: " + mode,
    "",
    "┏━━━ 01 • MAIN MENU ━━━┓",
    "┃  menu      • Full menu",
    "┃  hi        • Open menu",
    "┃  help      • Command help",
    "┃  ping      • Connection test",
    "┃  about     • Bot information",
    "┃  features  • Feature status",
    "┗━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "┏━━━ 02 • GROUP CONTROL ━━━┓",
    "┃  groupmenu       • Group menu",
    "┃  antilink on     • Enable Anti-Link",
    "┃  antilink off    • Disable Anti-Link",
    "┃  antilink status • Check status",
    "┗━━━━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "┏━━━ 03 • BOT SETTINGS ━━━┓",
    "┃  ownermenu       • Owner menu",
    "┃  mode status     • Check bot mode",
    "┃  mode private    • Private mode",
    "┃  mode public     • Public mode",
    "┗━━━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "┏━━━ 04 • EXTRA TOOLS ━━━┓",
    "┃  toolsmenu   • Tools menu",
    "┃  sticker     • Sticker preview",
    "┃  aichat      • AI chat preview",
    "┃  autoreply   • Auto Reply preview",
    "┃  replytest   • Test a reply",
    "┃  welcome     • Welcome preview",
    "┃  admin       • Admin preview",
    "┗━━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "✦ Send any command exactly as shown.",
    "✦ No dot or prefix is required.",
    "✦ Owner controls stay private.",
    settings?.whatsappRuntime === true
      ? "✅ FALCON MD is connected."
      : "◉ Local dashboard preview."
  ].join("\n");
}

function sectionMenu(title, lines) {
  return [
    "╔════════════════════════════╗",
    "║       ✦ FALCON MD ✦        ║",
    "╚════════════════════════════╝",
    "",
    "   " + title,
    "",
    ...lines.map(line => "  ▸ " + line),
    "",
    "↩ Send menu to return to main menu."
  ].join("\n");
}

const commands = {
  menu: settings => premiumMenu(settings),
  hi: settings => premiumMenu(settings),
  hii: settings => premiumMenu(settings),
  hey: settings => premiumMenu(settings),
  hello: settings => premiumMenu(settings),
  start: settings => premiumMenu(settings),
  mainmenu: settings => premiumMenu(settings),
  groupmenu: () => sectionMenu("GROUP CONTROL", [
    "antilink on — enable link removal",
    "antilink off — disable link removal",
    "antilink status — check current group setting",
    "welcome — welcome-message preview",
    "admin — admin-tools preview",
    "Note: Anti-Link works only where the bot is a group admin."
  ]),
  toolsmenu: () => sectionMenu("EXTRA TOOLS", [
    "sticker — sticker-tools preview",
    "aichat — AI-chat preview",
    "autoreply — browser-only Auto Reply preview",
    "replytest text — test a saved reply",
    "welcome — welcome-message preview"
  ]),
  ownermenu: () => sectionMenu("OWNER CONTROL", [
    "mode status — show current mode",
    "mode private — only owner commands",
    "mode public — allow general commands",
    "botname — show bot name",
    "owner — owner information"
  ]),

  help: () =>
    "Type commands without a dot. Try: menu, ping, botname, owner, about, features, mode status, antilink status, autoreply, or replytest hello.",

  ping: settings => settings?.whatsappRuntime === true ? "Pong! FALCON MD is connected to WhatsApp." : "Pong! FALCON MD command demo is running.",

  botname: settings =>
    `Bot name: ${settings?.botName?.trim() || "FALCON MD"} (${settings?.whatsappRuntime === true ? "server setting" : "browser-local setting only"}).`,

  owner: settings =>
    settings?.ownerName?.trim()
      ? `Owner: ${settings.ownerName.trim()} (${settings?.whatsappRuntime === true ? "server setting" : "browser-local setting only"}).`
      : settings?.whatsappRuntime === true
        ? "Owner name is not configured. Set OWNER_NAME before starting the WhatsApp bot."
        : "Owner information is not configured. Add it in Owner & Bot Settings.",

  about: settings => {
    const name = settings?.botName?.trim() || "FALCON MD";
    return settings?.whatsappRuntime === true
      ? `${name} is running as a WhatsApp-linked command bot. Only recognized commands receive replies.`
      : `${name} is currently a local command-system prototype. It is not connected to WhatsApp.`;
  },

  features: settings => [
    "FALCON MD — LOCAL FEATURE SETTINGS",
    ...Object.entries(featureLabels).map(([key, label]) =>
      key === "antilink" && settings?.whatsappRuntime === true
        ? "Anti-Link: per-group setting (use antilink status)"
        : `${label}: ${settings?.features?.[key] === true ? "ON" : "OFF"}`
    ),
    "",
    settings?.whatsappRuntime === true
      ? "Anti-Link is a live per-group control; other feature switches are dashboard previews."
      : "These are dashboard previews only; no WhatsApp actions are connected."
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
    const replyAll = settings?.autoReplyAll === true ? "ON" : "OFF";
    const defaultReply = String(settings?.autoReplyDefault ?? "").trim() || "(not set)";
    const lines = rules.length
      ? rules.map((rule, index) => `${index + 1}. When message contains "${rule.trigger}" → "${rule.reply}"`)
      : ["No custom trigger rules saved yet."];
    return [
      `Auto Reply preview is ${state}.`,
      `Reply to every message: ${replyAll}`,
      `Default reply: ${defaultReply}`,
      `Saved trigger rules: ${rules.length}`,
      ...lines,
      "",
      "Browser demo only. Replies are not sent to WhatsApp."
    ].join("\n");
  },

  replytest: (settings, sampleMessage) => {
    if (!sampleMessage.trim()) {
      return "Usage: replytest <sample message>. This tests local auto-reply settings only.";
    }
    const result = getAutoReplyResult(sampleMessage, settings);
    if (!result) {
      return settings?.features?.autoreply !== true
        ? "Auto Reply is OFF. Turn it ON in Feature Preview Switches first."
        : `No reply is configured for: ${sampleMessage}. Turn on Reply to every message or add a trigger rule.`;
    }
    const source = result.source === "rule" ? "MATCHED TRIGGER REPLY" : "DEFAULT REPLY TO EVERY MESSAGE";
    return `Sample message: ${sampleMessage}\n${source}: ${result.reply}\n\nPreview only. Nothing was sent to WhatsApp.`;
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
  return Object.keys(commands);
}