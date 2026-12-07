// Prefix-free command handlers shared by the local browser demo and WhatsApp runtime.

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
  return `${featureLabels[feature]} browser preview is ${enabled ? "ON" : "OFF"}. This does not perform a WhatsApp action.`;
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
    "╔════════════════════════════════╗",
    "║          ✦ FALCON MD ✦         ║",
    "║          SAFE CONTROL          ║",
    "╚════════════════════════════════╝",
    "",
    "       🔒 MODE: " + mode + " ONLY",
    "",
    "┏━━━ 01 • GENERAL ━━━┓",
    "┃  menu      • Main menu",
    "┃  hi        • Open menu",
    "┃  help      • Command help",
    "┃  ping      • Connection test",
    "┃  about     • Bot information",
    "┃  botname   • Bot name",
    "┃  owner     • Owner information",
    "┃  features  • Live feature status",
    "┃  safety    • Safety status",
    "┃  SHORTCUTS: m menu | g group | t tools | o owner",
    "┃  h help | p ping | s safety | f features",
    "┃  a about | bn bot name | ow owner info",
    "┃  ms mode status | mp private mode",
    "┗━━━━━━━━━━━━━━━━━━━┛",
    "",
    "┏━━━ 02 • OWNER CONTROL ━━━┓",
    "┃  ownermenu    • Owner menu",
    "┃  mode status • Check mode",
    "┃  mode private • Keep PRIVATE mode",
    "┗━━━━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "┏━━━ 03 • GROUP / TOOLS ━━━┓",
    "┃  groupmenu • Group feature status",
    "┃  toolsmenu • Tool feature status",
    "┃  Automatic actions: OFF",
    "┗━━━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "✦ No prefix or dot is required.",
    "✦ Only commands from the linked account are processed.",
    "✦ No auto-replies, public mode, message deletion, or bulk sending.",
    settings?.whatsappRuntime === true
      ? "✅ FALCON MD is connected."
      : "◉ Local browser demo."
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

const commandAliases = {
  m: "menu",
  g: "groupmenu",
  t: "toolsmenu",
  o: "ownermenu",
  h: "help",
  p: "ping",
  a: "about",
  bn: "botname",
  ow: "owner",
  f: "features",
  s: "safety"
};

const commands = {
  menu: settings => premiumMenu(settings),
  hi: settings => premiumMenu(settings),
  hii: settings => premiumMenu(settings),
  hey: settings => premiumMenu(settings),
  hello: settings => premiumMenu(settings),
  start: settings => premiumMenu(settings),
  mainmenu: settings => premiumMenu(settings),

  groupmenu: () => sectionMenu("GROUP CONTROL — SAFE STATUS", [
    "Automatic group moderation: DISABLED",
    "Anti-Link deletion: DISABLED",
    "Member removal/admin actions: NOT AVAILABLE",
    "No group messages are changed by FALCON MD."
  ]),

  toolsmenu: () => sectionMenu("TOOLS — AVAILABILITY", [
    "Sticker tools: browser preview only",
    "AI chat: not connected",
    "Auto Reply: browser preview only",
    "Welcome message: browser preview only",
    "These tools do not run in WhatsApp."
  ]),

  ownermenu: () => sectionMenu("OWNER CONTROL", [
    "mode status — show current mode",
    "mode private — keep PRIVATE mode",
    "PUBLIC mode is disabled.",
    "Only the linked account can run live commands."
  ]),

  help: () =>
    "Use commands without a dot or prefix. Live commands: menu, ping, botname, owner, about, features, safety, mode status. Advanced tools are browser previews only and are disabled in WhatsApp.",

  ping: settings => settings?.whatsappRuntime === true
    ? "Pong! FALCON MD is connected to WhatsApp in PRIVATE mode."
    : "Pong! FALCON MD browser command demo is running.",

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
      ? `${name} is an owner-controlled WhatsApp command bot. Other accounts do not trigger replies.`
      : `${name} is a local command-system prototype. It is not connected to WhatsApp.`;
  },

  safety: settings => settings?.whatsappRuntime === true
    ? [
        "FALCON MD SAFETY STATUS",
        "Access: PRIVATE / linked account only",
        "Automatic replies: OFF",
        "PUBLIC mode: DISABLED",
        "Anti-Link deletion: OFF",
        "Group/admin actions: OFF",
        "Bulk messaging: NOT AVAILABLE",
        "Media and AI tools: NOT CONNECTED",
        "",
        "Note: Baileys is unofficial. These settings reduce automated activity but cannot guarantee that WhatsApp will never restrict an account."
      ].join("\n")
    : [
        "FALCON MD BROWSER DEMO",
        "This page is not connected to WhatsApp.",
        "All feature toggles and reply tests are local previews only."
      ].join("\n"),

  features: settings => settings?.whatsappRuntime === true
    ? [
        "FALCON MD — LIVE FEATURE STATUS",
        "Owner commands: ON",
        "PRIVATE mode: ON",
        "Automatic replies: OFF",
        "Anti-Link deletion: OFF",
        "Group/admin actions: OFF",
        "Sticker / AI tools: NOT CONNECTED"
      ].join("\n")
    : [
        "FALCON MD — LOCAL FEATURE PREVIEWS",
        ...Object.entries(featureLabels).map(([key, label]) =>
          `${label}: ${settings?.features?.[key] === true ? "ON" : "OFF"}`
        ),
        "",
        "Browser preview only; no WhatsApp actions are connected."
      ].join("\n"),

  // The commands below remain available only in the local browser simulator.
  welcome: settings => {
    const template = settings?.welcomeMessage?.trim();
    const state = settings?.features?.welcome === true ? "ON" : "OFF";
    return template
      ? `Group Welcome browser preview is ${state}:\n${template}\n\nPreview only. This message is not sent to WhatsApp.`
      : `Group Welcome browser preview is ${state}. Set a welcome template in Owner & Bot Settings. Nothing is sent to WhatsApp.`;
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
      `Auto Reply browser preview is ${state}.`,
      `Reply to every message: ${replyAll}`,
      `Default reply: ${defaultReply}`,
      `Saved trigger rules: ${rules.length}`,
      ...lines,
      "",
      "Browser demo only. Replies are not sent to WhatsApp."
    ].join("\n");
  },

  replytest: (settings, sampleMessage) => {
    if (!sampleMessage.trim()) return "Usage: replytest <sample message>. This tests local browser preview settings only.";
    const result = getAutoReplyResult(sampleMessage, settings);
    if (!result) {
      return settings?.features?.autoreply !== true
        ? "Auto Reply browser preview is OFF. Turn it ON in Feature Preview Switches first."
        : `No reply is configured for: ${sampleMessage}.`;
    }
    const source = result.source === "rule" ? "MATCHED TRIGGER REPLY" : "DEFAULT REPLY PREVIEW";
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

  const handler = commands[commandAliases[command] || command];
  return handler ? handler(settings, parts.join(" ")) : null;
}

export function getCommandNames() {
  return Object.keys(commands);
}
