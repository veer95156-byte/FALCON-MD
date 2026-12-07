// FALCON MD — optional unofficial WhatsApp Web connection.
// Group controls are restricted to commands sent from this linked account.
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { handleMessage } from "./src/commands.js";
import { parseModeCommand, isPublicCommand, isOwnerChat } from "./src/access.js";

const PAIRING_MODE = process.argv.includes("--pair");
const AUTH_DIR = PAIRING_MODE ? ".whatsapp-session-pairing" : ".whatsapp-session";
const DATA_DIR = ".falcon-data";
const GROUP_SETTINGS_FILE = path.join(DATA_DIR, "groups.json");
const BOT_SETTINGS_FILE = path.join(DATA_DIR, "bot-settings.json");

const settings = {
  botName: process.env.BOT_NAME?.trim() || "FALCON MD",
  ownerName: process.env.OWNER_NAME?.trim() || "",
  whatsappRuntime: true,
  botMode: "PRIVATE",
  features: {}
};

let groupSettings = {};
let botMode = "private";
let reconnectTimer = null;
let stopping = false;

async function loadGroupSettings() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await readFile(GROUP_SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    groupSettings = parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[FALCON] Could not read group settings:", error.message);
    }
    groupSettings = {};
  }
}

async function saveGroupSettings() {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(GROUP_SETTINGS_FILE, JSON.stringify(groupSettings, null, 2), {
    mode: 0o600
  });
}
async function loadBotSettings() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await readFile(BOT_SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    botMode = parsed?.mode === "public" ? "public" : "private";
    settings.botMode = botMode.toUpperCase();
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[FALCON] Could not read bot settings:", error.message);
    }
    botMode = "private";
    settings.botMode = "PRIVATE";
  }
}

async function saveBotSettings() {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(BOT_SETTINGS_FILE, JSON.stringify({ mode: botMode }, null, 2), {
    mode: 0o600
  });
}

function normalizeJid(value) {
  return String(value ?? "").replace(/:\d+@/, "@").trim().toLowerCase();
}

function participantMatches(participant, jid) {
  const candidates = [
    participant?.id,
    participant?.jid,
    participant?.phoneNumber,
    participant?.lid
  ].filter(Boolean);
  return candidates.some(candidate => normalizeJid(candidate) === normalizeJid(jid));
}

function participantIsAdmin(participant) {
  return Boolean(
    participant?.admin === "admin" ||
    participant?.admin === "superadmin" ||
    participant?.isAdmin === true ||
    participant?.isSuperAdmin === true
  );
}

async function getGroupMetadata(sock, jid) {
  try {
    return await sock.groupMetadata(jid);
  } catch (error) {
    console.error("[FALCON] Could not read group admin list:", error.message);
    return null;
  }
}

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

function containsLink(text) {
  return /(?:https?:\/\/|www\.)\S+|\b(?:chat\.whatsapp\.com|wa\.me)\/\S+/i.test(text);
}

async function handleOwnerGroupCommand(sock, jid, text) {
  const match = text.trim().match(/^antilink(?:\s+(on|off|status))?$/i);
  if (!match) return false;

  if (!jid.endsWith("@g.us")) {
    await sock.sendMessage(jid, {
      text: "Group control commands must be sent inside the group you want to manage."
    });
    return true;
  }

  const action = (match[1] || "status").toLowerCase();
  const metadata = await getGroupMetadata(sock, jid);
  if (!metadata) {
    await sock.sendMessage(jid, {
      text: "I could not read this group's settings. Please try again."
    });
    return true;
  }

  const botParticipant = metadata.participants?.find(participant =>
    participantMatches(participant, sock.user?.id) ||
    participantMatches(participant, sock.user?.lid)
  );

  if (action === "on") {
    if (!participantIsAdmin(botParticipant)) {
      await sock.sendMessage(jid, {
        text: "FALCON MD needs group admin permission before Anti-Link can be enabled."
      });
      return true;
    }

    groupSettings[jid] = { ...(groupSettings[jid] || {}), antilink: true };
    await saveGroupSettings();
    await sock.sendMessage(jid, {
      text: "✅ Anti-Link is ON in this group. Links from non-admin members will be removed."
    });
    console.log(`[FALCON] Anti-Link enabled for group ${metadata.subject || jid}`);
    return true;
  }

  if (action === "off") {
    groupSettings[jid] = { ...(groupSettings[jid] || {}), antilink: false };
    await saveGroupSettings();
    await sock.sendMessage(jid, {
      text: "Anti-Link is OFF in this group."
    });
    console.log(`[FALCON] Anti-Link disabled for group ${metadata.subject || jid}`);
    return true;
  }

  const state = groupSettings[jid]?.antilink === true ? "ON" : "OFF";
  await sock.sendMessage(jid, {
    text: `Anti-Link status for this group: ${state}.\nOwner-only controls: antilink on / antilink off / antilink status`
  });
  return true;
}

async function handleOwnerCommand(sock, jid, text) {
  const requestedMode = parseModeCommand(text);
  if (requestedMode) {
    if (requestedMode === "status") {
      const response = "FALCON MD mode: " + botMode.toUpperCase() + ".\nUse mode private or mode public to change it.";
      await sock.sendMessage(jid, { text: response });
      return true;
    }

    botMode = requestedMode;
    settings.botMode = botMode.toUpperCase();
    await saveBotSettings();
    const detail = botMode === "private"
      ? "Only your linked WhatsApp account can use bot commands."
      : "Members can use regular commands. Owner controls remain private.";
    await sock.sendMessage(jid, {
      text: "✅ FALCON MD is now " + botMode.toUpperCase() + " mode. " + detail
    });
    console.log("[FALCON] Bot mode changed to " + botMode.toUpperCase());
    return true;
  }

  const groupCommandHandled = await handleOwnerGroupCommand(sock, jid, text);
  if (groupCommandHandled) return true;

  const reply = handleMessage(text, settings);
  if (!reply) return false;

  await sock.sendMessage(jid, { text: reply });
  console.log("[FALCON] Owner command handled: " + text.trim().split(" ")[0].toLowerCase());
  return true;
}

async function moderateGroupLink(sock, message, text) {
  const jid = message.key?.remoteJid;
  if (!jid?.endsWith("@g.us") || groupSettings[jid]?.antilink !== true) return false;
  if (!containsLink(text)) return false;

  const metadata = await getGroupMetadata(sock, jid);
  if (!metadata) return false;

  const senderJid = message.key?.participant;
  const sender = metadata.participants?.find(participant =>
    participantMatches(participant, senderJid)
  );
  if (!senderJid || !sender) {
    console.error("[FALCON] Could not verify the link sender's group role; leaving the message untouched.");
    return false;
  }

  // Group admins may still share links.
  if (participantIsAdmin(sender)) return false;

  // The linked account must itself be a group admin to remove another member's message.
  const botParticipant = metadata.participants?.find(participant =>
    participantMatches(participant, sock.user?.id) ||
    participantMatches(participant, sock.user?.lid)
  );
  if (!participantIsAdmin(botParticipant)) {
    console.error("[FALCON] Anti-Link is ON, but the linked account is not a group admin.");
    return false;
  }

  try {
    await sock.sendMessage(jid, { delete: message.key });
    await sock.sendMessage(jid, {
      text: "🔒 Links are restricted in this group. Only group admins may share links."
    });
    console.log(`[FALCON] Removed a non-admin link message from ${jid}`);
    return true;
  } catch (error) {
    console.error("[FALCON] Could not remove link message:", error.message);
    return false;
  }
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
      if (PAIRING_MODE && !sock.authState.creds.registered && !pairingCodeRequested) {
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
          console.log("Enter the code above on your phone. Do not share it with anyone.");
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
      console.log("✅ FALCON MD connected to WhatsApp using " + (PAIRING_MODE ? "phone-number pairing" : "QR/session") + ".");
      console.log("Bot mode: " + botMode.toUpperCase() + ". Owner commands work from this linked account in groups or its own chat.");
      console.log("Owner controls: mode private/public/status; antilink on/off/status in a group.");
      console.log("Make this linked account a group admin to enable link removal.");
    }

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
    console.log(`[WhatsApp] Message update: type=${event.type}, count=${event.messages?.length ?? 0}`);
    if (event.type !== "notify" && event.type !== "append") return;

    for (const message of event.messages ?? []) {
      const jid = message.key?.remoteJid;
      if (!jid || jid === "status@broadcast") continue;

      const text = extractText(message.message);
      if (!text) continue;

      const fromMe = message.key?.fromMe === true;

      if (fromMe) {
        // The linked account can run every supported command in groups and its own chat.
        // Its messages to unrelated private chats are ignored to avoid accidental replies.
        if (jid.endsWith("@g.us") || isOwnerChat(sock, jid)) {
          try {
            await handleOwnerCommand(sock, jid, text);
          } catch (error) {
            console.error("[FALCON] Owner command failed:", error?.message ?? error);
          }
        }
        continue;
      }

      if (event.type !== "notify") continue;

      const requestedMode = parseModeCommand(text);
      const antiLinkParts = text.trim().toLowerCase().split(" ").filter(Boolean);
      const isAntiLinkControl =
        antiLinkParts[0] === "antilink" &&
        antiLinkParts.length <= 2 &&
        (antiLinkParts.length === 1 || ["on", "off", "status"].includes(antiLinkParts[1]));

      // Owner-only commands are never granted by PUBLIC mode.
      if (botMode === "public" && requestedMode) {
        await sock.sendMessage(jid, {
          text: "Only the bot owner can change PRIVATE/PUBLIC mode."
        });
        continue;
      }
      if (botMode === "public" && isAntiLinkControl) {
        const state = groupSettings[jid]?.antilink === true ? "ON" : "OFF";
        await sock.sendMessage(jid, {
          text: "Anti-Link is " + state + ". Only the bot owner can change this setting."
        });
        continue;
      }

      // Anti-Link moderation remains active regardless of PRIVATE/PUBLIC command mode.
      const deleted = await moderateGroupLink(sock, message, text);
      if (deleted) continue;

      if (!isPublicCommand(text, botMode)) {
        if (botMode === "private") {
          console.log("[FALCON] Ignored message from non-owner while in PRIVATE mode.");
        } else {
          console.log("[FALCON] Command not available to public users: " + text.trim().split(" ")[0].toLowerCase());
        }
        continue;
      }

      const reply = handleMessage(text, settings);
      if (!reply) continue;

      try {
        await sock.sendMessage(jid, { text: reply });
        console.log("[WhatsApp] Public command reply sent: " + text.trim().split(" ")[0].toLowerCase());
      } catch (error) {
        console.error("[WhatsApp] Could not send public command reply:", error?.message ?? error);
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
  Promise.all([loadGroupSettings(), loadBotSettings()])
    .then(connectToWhatsApp)
    .catch(error => {
      console.error("FALCON MD could not start:", error);
      process.exitCode = 1;
    });
}
