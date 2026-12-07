// FALCON MD — owner-controlled WhatsApp command bot.
// Baileys is an unofficial WhatsApp Web integration. No automated replies,
// public command mode, group moderation, bulk messaging, or media processing.
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleMessage } from "./src/commands.js";
import { createControlToken, startControlPanel } from "./src/control-panel.js";
import { parseModeCommand, isOwnerChat } from "./src/access.js";

const PAIRING_MODE = process.argv.includes("--pair");
const AUTH_DIR = PAIRING_MODE ? ".whatsapp-session-pairing" : ".whatsapp-session";
const BOT_MODE = "PRIVATE";

const settings = {
  botName: process.env.BOT_NAME?.trim() || "FALCON MD",
  ownerName: process.env.OWNER_NAME?.trim() || "",
  whatsappRuntime: true,
  botMode: BOT_MODE,
  botEnabled: true,
  menuEnabled: true,
  infoEnabled: true,
  features: {}
};

const LIVE_COMMANDS = new Set([
  "menu", "hi", "hii", "hey", "hello", "start", "mainmenu",
  "groupmenu", "toolsmenu", "ownermenu",
  "m", "g", "t", "o", "h", "p", "a", "bn", "ow", "f", "s",
  "help", "ping", "about", "botname", "owner", "features", "safety"
]);

const PREVIEW_ONLY_COMMANDS = new Set([
  "welcome", "admin", "antilink", "sticker", "aichat", "autoreply", "replytest"
]);

let reconnectTimer = null;
let stopping = false;
let whatsappConnected = false;

const MENU_COMMANDS = new Set([
  "menu", "hi", "hii", "hey", "hello", "start", "mainmenu",
  "groupmenu", "toolsmenu", "ownermenu", "m", "g", "t", "o"
]);
const INFO_COMMANDS = new Set([
  "help", "ping", "about", "botname", "owner", "features", "safety",
  "h", "p", "a", "bn", "ow", "f", "s"
]);

function extractText(message = {}) {
  const content =
    message.ephemeralMessage?.message ??
    message.viewOnceMessage?.message ??
    message.viewOnceMessageV2?.message ??
    message;

  return (
    content.conversation ??
    content.extendedTextMessage?.text ??
    content.imageMessage?.caption ??
    content.videoMessage?.caption ??
    ""
  ).trim();
}

async function sendText(sock, jid, text) {
  await sock.sendMessage(jid, { text });
}

async function handleOwnerCommand(sock, jid, text) {
  if (!settings.botEnabled) return false;

  const requestedMode = parseModeCommand(text);
  if (requestedMode) {
    if (requestedMode === "public") {
      await sendText(sock, jid,
        "PUBLIC mode is disabled. FALCON MD stays PRIVATE and accepts commands only from its linked account.");
      return true;
    }

    await sendText(sock, jid,
      requestedMode === "private"
        ? "FALCON MD is already in PRIVATE mode. Only commands sent from this linked account are processed."
        : "FALCON MD mode: PRIVATE (locked).");
    return true;
  }

  const command = text.trim().split(/\s+/)[0]?.toLowerCase();
  if (MENU_COMMANDS.has(command) && !settings.menuEnabled) return false;
  if (INFO_COMMANDS.has(command) && !settings.infoEnabled) return false;
  if (!LIVE_COMMANDS.has(command)) {
    if (PREVIEW_ONLY_COMMANDS.has(command)) {
      await sendText(sock, jid,
        "This command is a browser-only preview and is disabled in WhatsApp. No action was performed.");
      return true;
    }
    return false;
  }

  const reply = handleMessage(text, settings);
  if (!reply) return false;

  await sendText(sock, jid, reply);
  console.log("[FALCON] Owner command handled: " + command);
  return true;
}

const CONTROL_SETTINGS_FILE = path.join(".falcon-data", "control-settings.json");

function getControlSettings() {
  return {
    connected: whatsappConnected,
    mode: "PRIVATE",
    botEnabled: settings.botEnabled,
    menuEnabled: settings.menuEnabled,
    infoEnabled: settings.infoEnabled,
    botName: settings.botName,
    ownerName: settings.ownerName
  };
}

async function loadControlSettings() {
  const { mkdir, readFile } = await import("node:fs/promises");
  await mkdir(".falcon-data", { recursive: true });
  try {
    const saved = JSON.parse(await readFile(CONTROL_SETTINGS_FILE, "utf8"));
    settings.botEnabled = saved.botEnabled !== false;
    settings.menuEnabled = saved.menuEnabled !== false;
    settings.infoEnabled = saved.infoEnabled !== false;
    if (typeof saved.botName === "string") settings.botName = saved.botName.slice(0, 48);
    if (typeof saved.ownerName === "string") settings.ownerName = saved.ownerName.slice(0, 48);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[FALCON] Could not read control settings:", error.message);
  }
}

async function updateControlSettings(patch) {
  for (const key of ["botEnabled", "menuEnabled", "infoEnabled"]) {
    if (key in patch) settings[key] = patch[key];
  }
  for (const key of ["botName", "ownerName"]) {
    if (key in patch) settings[key] = patch[key].trim().slice(0, 48);
  }
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(".falcon-data", { recursive: true });
  await writeFile(CONTROL_SETTINGS_FILE, JSON.stringify({
    botEnabled: settings.botEnabled,
    menuEnabled: settings.menuEnabled,
    infoEnabled: settings.infoEnabled,
    botName: settings.botName,
    ownerName: settings.ownerName
  }, null, 2), { mode: 0o600 });
}

async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  const sock = makeWASocket({
    auth: state,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on("creds.update", saveCreds);

  let pairingCodeRequested = false;

  sock.ev.on("connection.update", async update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      if (PAIRING_MODE && !state.creds.registered && !pairingCodeRequested) {
        pairingCodeRequested = true;
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        try {
          console.log("\nPAIRING CODE MODE — QR is disabled.");
          const phoneNumber = (await rl.question(
            "Enter your WhatsApp number with country code, digits only (India: 91 followed by your number): "
          )).trim();
          if (!/^[1-9][0-9]{7,14}$/.test(phoneNumber)) {
            throw new Error("Enter 8–15 digits with country code. Do not use +, spaces, or dashes.");
          }
          const code = await sock.requestPairingCode(phoneNumber);
          console.log("\nYour WhatsApp pairing code: " + code);
          console.log("On your phone: WhatsApp > Linked devices > Link a device > Link with phone number instead.");
          console.log("Enter the code on your phone. Never share it with anyone.");
        } catch (error) {
          pairingCodeRequested = false;
          console.error("[FALCON] Could not generate pairing code:", error?.message ?? error);
        } finally {
          rl.close();
        }
      } else if (!PAIRING_MODE) {
        console.log("\nScan this QR using WhatsApp > Linked devices > Link a device:\n");
        qrcode.generate(qr, { small: true });
      }
    }

    if (connection === "open") {
      whatsappConnected = true;
      console.log("✅ FALCON MD connected to WhatsApp.");
      console.log("Mode: PRIVATE only. Commands from other accounts are ignored.");
      console.log("Automatic replies, public mode, Anti-Link deletion, group actions, and bulk messaging are disabled.");
    }

    if (connection === "close") whatsappConnected = false;

    if (connection === "close" && !stopping) {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        console.error("WhatsApp session logged out. Remove the linked device in WhatsApp before setting up again.");
        return;
      }

      if (!reconnectTimer) {
        console.log("Connection closed. Reconnecting in 5 seconds...");
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connectToWhatsApp().catch(error => {
            console.error("Reconnect failed:", error);
          });
        }, 5000);
      }
    }
  });

  sock.ev.on("messages.upsert", async event => {
    if (event.type !== "notify" && event.type !== "append") return;

    for (const message of event.messages ?? []) {
      const jid = message.key?.remoteJid;
      if (!jid || jid === "status@broadcast" || message.key?.fromMe !== true) continue;

      const text = extractText(message.message);
      if (!text) continue;

      // The linked account may control the bot in its own chat or a group.
      // Other people's messages never trigger replies or moderation actions.
      if (!jid.endsWith("@g.us") && !isOwnerChat(sock, jid)) continue;

      try {
        await handleOwnerCommand(sock, jid, text);
      } catch (error) {
        console.error("[FALCON] Owner command failed:", error?.message ?? error);
      }
    }
  });

  return sock;
}

process.on("SIGINT", () => {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  console.log("\nFALCON MD stopped.");
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  process.exit(0);
});

const isMainFile =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainFile) {
  Promise.resolve().then(async () => {
    await loadControlSettings();
    const token = createControlToken();
    const port = Number(process.env.CONTROL_PANEL_PORT || 8787);
    await startControlPanel({
      token,
      port,
      getSettings: getControlSettings,
      updateSettings: updateControlSettings
    });
    console.log("\n🌐 FALCON MD Control Panel: port " + port);
    console.log("Open Codespaces Ports tab and forward port " + port + ".");
    console.log("PRIVATE dashboard access code (keep secret): " + token + "\n");
    await connectToWhatsApp();
  }).catch(error => {
    console.error("FALCON MD could not start:", error);
    process.exitCode = 1;
  });
}
