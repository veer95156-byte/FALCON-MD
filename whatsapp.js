// FALCON MD — optional unofficial WhatsApp Web connection.
// This replies only to recognized prefix-free commands; it does not broadcast.
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleMessage } from "./src/commands.js";

const AUTH_DIR = ".whatsapp-session";
const settings = {
  botName: process.env.BOT_NAME?.trim() || "FALCON MD",
  ownerName: process.env.OWNER_NAME?.trim() || "",
  whatsappRuntime: true,
  features: {}
};

let reconnectTimer = null;
let stopping = false;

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

async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  const sock = makeWASocket({
    auth: state,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("\nScan this QR using WhatsApp > Linked devices > Link a device:\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("✅ FALCON MD connected to WhatsApp.");
      console.log("Only recognized bot commands will receive replies.");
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
    if (event.type !== "notify") return;

    for (const message of event.messages ?? []) {
      if (message.key?.fromMe) continue;

      const jid = message.key?.remoteJid;
      if (!jid || jid === "status@broadcast") continue;

      const text = extractText(message.message);
      if (!text) {
        console.log("[WhatsApp] Incoming message has no supported text/caption.");
        continue;
      }

      // No prefix is required: users can type "menu", "ping", etc.
      const commandName = text.trim().split(/\\s+/)[0].toLowerCase();
      const reply = handleMessage(text, settings);
      if (!reply) {
        console.log(`[WhatsApp] Text received; no matching command: ${commandName}`);
        continue;
      }

      console.log(`[WhatsApp] Recognized command: ${commandName}. Sending reply...`);
      try {
        await sock.sendMessage(jid, { text: reply });
        console.log(`[WhatsApp] Reply sent for command: ${commandName}`);
      } catch (error) {
        console.error("[WhatsApp] Could not send command reply:", error?.message ?? error);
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
  connectToWhatsApp().catch(error => {
    console.error("FALCON MD could not start:", error);
    process.exitCode = 1;
  });
}
