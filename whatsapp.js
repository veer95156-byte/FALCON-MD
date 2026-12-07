// FALCON MD — focused group tools: Anti-Link and Welcome Message only.
// Baileys is an unofficial WhatsApp Web integration; account restrictions remain possible.
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { loadOrCreateControlToken, startControlPanel } from "./src/control-panel.js";
import { InactivityTracker, normalizeMemberJid } from "./src/inactivity.js";
import { extractMessageText, containsLink } from "./src/anti-link.js";
import { buildGroupDeleteKeys, findParticipantByJids } from "./src/jid.js";
import { resetGroupSenderKeyMemory } from "./src/group-sender-key.js";

const PAIRING_MODE = process.argv.includes("--pair");
const AUTH_DIR = process.env.WHATSAPP_AUTH_DIR ||
  (PAIRING_MODE ? ".whatsapp-session-pairing" : ".whatsapp-session");
const DATA_DIR = process.env.FALCON_DATA_DIR || ".falcon-data";
const CONTROL_SETTINGS_FILE = path.join(DATA_DIR, "control-settings.json");

const settings = {
  antiLinkEnabled: false,
  welcomeEnabled: false,
  welcomeMessage: "Welcome {name} to {group}! Please read the group rules and enjoy your stay.",
  connected: false
};

let reconnectTimer = null;
let stopping = false;
let dashboardNoticeSent = false;
let currentSocket = null;
let inactivityTracker = null;
let heartbeatTimer = null;

function getDashboardUrl(port) {
  const configured = process.env.FALCON_DASHBOARD_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).toString().replace(/\/$/, "");
    } catch {
      console.warn("[FALCON] FALCON_DASHBOARD_URL is not a valid URL.");
    }
  }

  const codespace = process.env.CODESPACE_NAME?.trim();
  const forwardingDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN?.trim();
  if (codespace && forwardingDomain) {
    return `https://${codespace}-${port}.${forwardingDomain}`;
  }

  if (process.env.TERMUX_VERSION || process.env.PREFIX?.includes("com.termux")) {
    return `http://127.0.0.1:${port}`;
  }

  return null;
}

function getOwnWhatsAppJid(sock) {
  const phoneNumber = sock.user?.phoneNumber;
  if (phoneNumber) {
    const digits = String(phoneNumber).replace(/\D/g, "");
    if (digits.length >= 8 && digits.length <= 15) return digits + "@s.whatsapp.net";
  }

  const candidates = [sock.user?.id, sock.user?.lid].filter(Boolean);
  for (const value of candidates) {
    const jid = String(value).replace(/:\d+@/, "@").trim();
    if (jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid")) return jid;
  }
  return null;
}

async function sendDashboardDetailsToSelf(sock, { token, port }) {
  if (dashboardNoticeSent) return;

  const ownJid = getOwnWhatsAppJid(sock);
  if (!ownJid) {
    console.warn("[FALCON] Could not identify the linked WhatsApp account for the dashboard note.");
    return;
  }

  const dashboardUrl = getDashboardUrl(port);
  const linkLine = dashboardUrl
    ? "Dashboard link: " + dashboardUrl
    : "Dashboard: Open the forwarded port " + port + " in the Codespaces Ports tab.";

  const message = [
    "🦅 FALCON MD — DASHBOARD ACCESS",
    "",
    linkLine,
    "",
    "Dashboard access code: " + token,
    "",
    "Keep this message private. Anyone with this code and access to the dashboard link may change your group settings.",
    "For Codespaces, sign in to the same GitHub account and keep the Codespace running."
  ].join("\n");

  try {
    await sock.sendMessage(ownJid, { text: message });
    dashboardNoticeSent = true;
    console.log("[FALCON] Dashboard link and access code sent to your WhatsApp Message Yourself chat.");
  } catch (error) {
    console.error("[FALCON] Could not send dashboard details to the linked account:", error?.message ?? error);
  }
}

function normalizeJid(value) {
  return String(value ?? "").replace(/:\d+@/, "@").trim().toLowerCase();
}

function participantMatches(participant, jid) {
  if (!participant || !jid) return false;
  const candidates = [
    participant.id,
    participant.jid,
    participant.phoneNumber,
    participant.lid,
    participant.jid
  ].filter(Boolean);
  return candidates.some(candidate => normalizeJid(candidate) === normalizeJid(jid));
}

function participantIsAdmin(participant) {
  return participant?.admin === "admin" ||
    participant?.admin === "superadmin" ||
    participant?.isAdmin === true ||
    participant?.isSuperAdmin === true;
}

function getMentionJid(participant, fallbackIds = []) {
  const candidates = [
    participant?.phoneNumber,
    participant?.id,
    participant?.jid,
    participant?.lid,
    ...fallbackIds
  ]
    .filter(value => typeof value === "string" && value.includes("@"))
    .map(normalizeJid);

  return candidates.find(value => value.endsWith("@s.whatsapp.net")) ||
    candidates.find(value => value.endsWith("@lid")) ||
    null;
}

async function sendLinkWarning(sock, groupJid, mentionJid, signalKeyStore) {
  if (!mentionJid) {
    console.warn("[FALCON] Could not find a mentionable sender ID for the link warning.");
    return false;
  }

  const memberLabel = mentionJid.split("@")[0].split(":")[0];
  const warning = [
    "⚠️ चेतावनी",
    "",
    `@${memberLabel}, समूह में किसी भी प्रकार का लिंक साझा करना मना है।`,
    "कृपया आगे से समूह में लिंक न भेजें।",
    "",
    "यदि आपने दोबारा लिंक साझा किया, तो आपको समूह से हटा दिया जाएगा और फिर दोबारा समूह में नहीं जोड़ा जाएगा।",
    "",
    "कृपया समूह के नियमों का पालन करें।"
  ].join("\n");

  try {
    // Reset this group's distribution memory before every outbound group
    // message, not only before the revoke request.
    try {
      await resetGroupSenderKeyMemory(signalKeyStore, groupJid);
      console.log("[FALCON] Refreshed group sender-key memory before link warning.");
    } catch (resetError) {
      console.warn("[FALCON] Could not refresh sender-key memory before warning:",
        resetError?.message ?? resetError);
    }

    await sock.sendMessage(groupJid, {
      text: warning,
      mentions: [mentionJid]
    });
    console.log("[FALCON] Submitted Hindi link warning for " + mentionJid);
    return true;
  } catch (error) {
    console.error("[FALCON] Could not send link warning:", error?.message ?? error);
    return false;
  }
}

async function getGroupMetadata(sock, jid) {
  try {
    return await sock.groupMetadata(jid);
  } catch (error) {
    console.error("[FALCON] Could not read group details:", error?.message ?? error);
    return null;
  }
}

async function moderateGroupLink(sock, message, signalKeyStore) {
  const jid = message.key?.remoteJid;
  if (!jid?.endsWith("@g.us")) return false;

  if (!settings.antiLinkEnabled) return false;

  const text = extractMessageText(message.message);
  if (!text || !containsLink(text)) return false;

  console.log("[FALCON] Link detected in group " + jid + ".");

  const senderIds = [
    message.key?.participant,
    message.key?.participantAlt,
    message.participant,
    message.participantAlt
  ].filter(value => typeof value === "string" && value.includes("@"));

  if (senderIds.length === 0) {
    console.warn("[FALCON] Link detected, but WhatsApp did not provide a sender ID. Message left untouched.");
    return false;
  }

  const metadata = await getGroupMetadata(sock, jid);
  if (!metadata) {
    console.warn("[FALCON] Link detected, but group member details could not be loaded.");
    return false;
  }

  const sender = await findParticipantByJids(
    metadata.participants || [],
    senderIds,
    sock.signalRepository?.lidMapping
  );

  if (!sender) {
    const idKinds = senderIds.map(value =>
      value.endsWith("@lid") ? "LID" :
      value.endsWith("@s.whatsapp.net") ? "phone JID" : "other JID"
    );
    console.warn(
      "[FALCON] Link detected, but sender was not matched in the group roster. " +
      "Sender ID types: " + [...new Set(idKinds)].join(", ") +
      "; group addressing mode: " + (metadata.addressingMode || "unknown") +
      ". Message left untouched to avoid deleting an admin's message."
    );
    return false;
  }

  const senderRole = participantIsAdmin(sender) ? "admin" : "normal member";
  console.log(
    "[FALCON] Link sender matched as " + senderRole +
    "; group addressing mode: " + (metadata.addressingMode || "unknown") + "."
  );

  if (participantIsAdmin(sender)) {
    console.log("[FALCON] Link was sent by a group admin; admins are exempt.");
    return false;
  }

  const botIds = [
    sock.user?.id,
    sock.user?.lid,
    sock.user?.phoneNumber,
    sock.user?.jid,
    getOwnWhatsAppJid(sock)
  ].filter(Boolean);
  const botParticipant = await findParticipantByJids(
    metadata.participants || [],
    botIds,
    sock.signalRepository?.lidMapping
  );

  if (!botParticipant) {
    console.warn("[FALCON] Link detected, but the bot account could not be matched in the group's member list. Check WhatsApp LID/phone-number pairing and bot group membership.");
    return false;
  }

  if (!participantIsAdmin(botParticipant)) {
    console.warn("[FALCON] Link detected, but the bot is not a group admin. Promote the bot to admin; message left untouched.");
    return false;
  }

  const mentionJid = getMentionJid(sender, senderIds);

  // Refresh only this group's SenderKey distribution cache before sending
  // the revoke. This helps recipients decrypt the delete protocol message.
  try {
    await resetGroupSenderKeyMemory(signalKeyStore, jid);
    console.log("[FALCON] Refreshed group sender-key distribution memory before link deletion.");
  } catch (error) {
    console.warn("[FALCON] Could not refresh group sender-key memory; continuing with current state:",
      error?.message ?? error);
  }

  const deleteKeys = buildGroupDeleteKeys(message.key);
  let deleted = false;
  let deleteError = null;

  // Groups can address members by PN or LID. Try the group's preferred
  // address first, then the alternate JID carried on the original message.
  for (let index = 0; index < deleteKeys.length; index++) {
    try {
      await sock.sendMessage(jid, { delete: deleteKeys[index] });
      deleted = true;
      console.log(
        "[FALCON] Sent delete-for-everyone request for a non-admin link in " +
        (metadata.subject || jid) +
        " (original WhatsApp message key)."
      );
      break;
    } catch (error) {
      deleteError = error;
      console.warn(
        "[FALCON] Link deletion attempt " + (index + 1) +
        " did not succeed:",
        error?.message ?? error
      );
    }
  }

  if (!deleted) {
    console.error("[FALCON] Could not remove link message after trying all available participant IDs:",
      deleteError?.message ?? deleteError ?? "No valid participant ID was available.");
    console.error("[FALCON] Confirm the bot is a group admin and that WhatsApp permits message deletion in this group.");
    return false;
  }

  await sendLinkWarning(sock, jid, mentionJid, signalKeyStore);
  return true;
}

function makeWelcomeText(template, participantIds, groupName) {
  const names = participantIds.map(jid => "@" + String(jid).split("@")[0]);
  return template
    .slice(0, 500)
    .replaceAll("{name}", names.join(", "))
    .replaceAll("{group}", groupName || "this group");
}

async function handleNewParticipants(sock, update) {
  if (!settings.welcomeEnabled || update?.action !== "add") return;

  const jid = update.id;
  const participantIds = Array.isArray(update.participants)
    ? update.participants
        .map(value => typeof value === "string" ? value : value?.id || value?.jid || value?.lid || value?.phoneNumber)
        .filter(value => typeof value === "string" && value.includes("@"))
    : [];

  if (!jid?.endsWith("@g.us") || participantIds.length === 0) return;

  const metadata = await getGroupMetadata(sock, jid);
  const groupName = metadata?.subject || "this group";
  const text = makeWelcomeText(settings.welcomeMessage, participantIds, groupName);

  try {
    await sock.sendMessage(jid, { text, mentions: participantIds });
    console.log("[FALCON] Welcome message sent in " + groupName);
  } catch (error) {
    console.error("[FALCON] Could not send welcome message:", error?.message ?? error);
  }
}

function getControlSettings() {
  return {
    connected: settings.connected,
    antiLinkEnabled: settings.antiLinkEnabled,
    welcomeEnabled: settings.welcomeEnabled,
    welcomeMessage: settings.welcomeMessage
  };
}

async function loadControlSettings() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    const saved = JSON.parse(await readFile(CONTROL_SETTINGS_FILE, "utf8"));
    settings.antiLinkEnabled = saved.antiLinkEnabled === true;
    settings.welcomeEnabled = saved.welcomeEnabled === true;
    if (typeof saved.welcomeMessage === "string") {
      settings.welcomeMessage = saved.welcomeMessage.slice(0, 500);
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[FALCON] Could not read control settings:", error.message);
    }
  }
}

async function updateControlSettings(patch) {
  if ("antiLinkEnabled" in patch) settings.antiLinkEnabled = patch.antiLinkEnabled;
  if ("welcomeEnabled" in patch) settings.welcomeEnabled = patch.welcomeEnabled;
  if ("welcomeMessage" in patch) settings.welcomeMessage = patch.welcomeMessage.trim().slice(0, 500);

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(CONTROL_SETTINGS_FILE, JSON.stringify({
    antiLinkEnabled: settings.antiLinkEnabled,
    welcomeEnabled: settings.welcomeEnabled,
    welcomeMessage: settings.welcomeMessage
  }, null, 2), { mode: 0o600 });
}

async function connectToWhatsApp(dashboardInfo = null) {
  await mkdir(AUTH_DIR, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const sock = makeWASocket({
    auth: state,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });
  currentSocket = sock;

  sock.ev.on("creds.update", saveCreds);
  let pairingCodeRequested = false;

  sock.ev.on("connection.update", async update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      if (PAIRING_MODE && !state.creds.registered && !pairingCodeRequested) {
        pairingCodeRequested = true;
        let rl = null;
        try {
          console.log("\\nPAIRING CODE MODE — QR is disabled.");
          let phoneNumber = process.env.WHATSAPP_PAIRING_NUMBER?.trim() || "";
          if (!phoneNumber && process.stdin.isTTY) {
            rl = createInterface({ input: process.stdin, output: process.stdout });
            phoneNumber = (await rl.question(
              "Enter your WhatsApp number with country code, digits only (India: 91 followed by your number): "
            )).trim();
          }
          if (!phoneNumber) {
            throw new Error("For server setup, add WHATSAPP_PAIRING_NUMBER (country code + digits) in the hosting service environment, then restart.");
          }
          if (!/^[1-9][0-9]{7,14}$/.test(phoneNumber)) {
            throw new Error("Enter 8–15 digits with country code. Do not use +, spaces, or dashes.");
          }
          const code = await sock.requestPairingCode(phoneNumber);
          console.log("\\nYour WhatsApp pairing code: " + code);
          console.log("On your phone: WhatsApp > Linked devices > Link a device > Link with phone number instead.");
          console.log("Enter the code on your own phone. Never share it with anyone.");
        } catch (error) {
          pairingCodeRequested = false;
          console.error("[FALCON] Could not generate pairing code:", error?.message ?? error);
        } finally {
          rl?.close();
        }
      } else if (!PAIRING_MODE) {
        console.log("\\nScan this QR using WhatsApp > Linked devices > Link a device:\\n");
        qrcode.generate(qr, { small: true });
      }
    }

    if (connection === "open") {
      settings.connected = true;
      console.log("✅ FALCON MD connected to WhatsApp.");
      console.log("Live features: " +
        (settings.antiLinkEnabled ? "Anti-Link ON" : "Anti-Link OFF") + " · " +
        (settings.welcomeEnabled ? "Welcome ON" : "Welcome OFF"));
      if (!settings.antiLinkEnabled) {
        console.warn("[FALCON] Anti-Link is OFF. Turn it ON in the dashboard before testing links.");
      }

      if (inactivityTracker) {
        try {
          const groups = await sock.groupFetchAllParticipating();
          const tracking = await inactivityTracker.beginMonitoring(groups);
          if (tracking.resetAfterDowntime) {
            console.log("[FALCON] Inactivity baseline reset after an extended bot downtime.");
          }
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          heartbeatTimer = setInterval(async () => {
            try {
              const heartbeat = await inactivityTracker.heartbeat();
              if (heartbeat.resetAfterDowntime) {
                console.log("[FALCON] Inactivity baseline reset after a long pause.");
              }
            } catch (error) {
              console.error("[FALCON] Inactivity heartbeat failed:", error?.message ?? error);
            }
          }, 60_000);
          heartbeatTimer.unref?.();
        } catch (error) {
          console.error("[FALCON] Could not initialize inactivity tracking:", error?.message ?? error);
        }
      }

      if (dashboardInfo?.token && Number.isInteger(dashboardInfo.port)) {
        await sendDashboardDetailsToSelf(sock, dashboardInfo);
      }
    }

    if (connection === "close") {
      settings.connected = false;
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (currentSocket === sock) currentSocket = null;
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
          connectToWhatsApp(dashboardInfo).catch(error => {
            console.error("Reconnect failed:", error);
          });
        }, 5000);
      }
    }
  });

  sock.ev.on("messages.upsert", async event => {
    if (event.type !== "notify") return;
    for (const message of event.messages ?? []) {
      if (message.key?.fromMe === true) continue;

      const groupJid = message.key?.remoteJid;
      const senderIds = [
        message.key?.participantAlt,
        message.key?.participant,
        message.participantAlt,
        message.participant
      ].filter(value => typeof value === "string" && value.includes("@"));

      // Activity tracking must never block group moderation if its file write fails.
      if (groupJid?.endsWith("@g.us") && inactivityTracker && senderIds.length) {
        try {
          await inactivityTracker.recordMessage(groupJid, senderIds, message.pushName || "");
        } catch (error) {
          console.error("[FALCON] Inactivity tracking failed; Anti-Link will still run:", error?.message ?? error);
        }
      }

      try {
        await moderateGroupLink(sock, message, state.keys);
      } catch (error) {
        console.error("[FALCON] Anti-Link handler error:", error?.message ?? error);
      }
    }
  });

  sock.ev.on("group-participants.update", async update => {
    try {
      if (inactivityTracker) await inactivityTracker.recordParticipantUpdate(update);
      await handleNewParticipants(sock, update);
    } catch (error) {
      console.error("[FALCON] Group participant handler error:", error?.message ?? error);
    }
  });

  return sock;
}

function getConnectedSocket() {
  if (!settings.connected || !currentSocket) {
    throw new Error("WhatsApp is not connected. Start the bot and try again.");
  }
  return currentSocket;
}

function getBotParticipantIds(sock) {
  return [sock.user?.id, sock.user?.lid, sock.user?.phoneNumber]
    .filter(Boolean)
    .map(normalizeMemberJid);
}

async function getInactiveGroupsForPanel() {
  const sock = getConnectedSocket();
  const groups = await sock.groupFetchAllParticipating();
  await inactivityTracker.seedGroups(groups);
  return Object.values(groups).map(group => ({
    jid: group.id,
    subject: group.subject || group.id,
    memberCount: Array.isArray(group.participants) ? group.participants.length : 0
  })).sort((a, b) => a.subject.localeCompare(b.subject));
}

async function getInactiveMembersForPanel(groupJid) {
  const sock = getConnectedSocket();
  const normalized = normalizeMemberJid(groupJid);
  if (!normalized.endsWith("@g.us")) throw new Error("Select a valid group.");
  const metadata = await sock.groupMetadata(normalized);
  return inactivityTracker.listInactiveMembers(metadata, getBotParticipantIds(sock));
}

async function getSelectedInactiveMembers(sock, groupJid, participantJids) {
  const normalized = normalizeMemberJid(groupJid);
  if (!normalized.endsWith("@g.us")) throw new Error("Select a valid group.");
  const ids = [...new Set(participantJids.map(normalizeMemberJid))];
  if (!ids.length || ids.length > 10 || ids.some(id => !id.includes("@"))) {
    throw new Error("Select between 1 and 10 members.");
  }
  const metadata = await sock.groupMetadata(normalized);
  const inactive = await inactivityTracker.listInactiveMembers(metadata, getBotParticipantIds(sock));
  const byJid = new Map(inactive.map(member => [member.jid, member]));
  const selected = ids.map(id => byJid.get(id)).filter(Boolean);
  if (selected.length !== ids.length) {
    throw new Error("Some selected members are no longer eligible. Refresh the inactive list.");
  }
  return { groupJid: normalized, metadata, selected };
}

async function warnInactiveMembersForPanel(groupJid, participantJids) {
  const sock = getConnectedSocket();
  const { groupJid: normalized, selected } =
    await getSelectedInactiveMembers(sock, groupJid, participantJids);
  const mentions = selected.map(member => member.mentionJid || member.actionJid || member.jid);
  const mentionText = selected.map(member => "@" + (member.mentionJid || member.actionJid || member.jid).split("@")[0].split(":")[0]).join(" ");
  const message = [
    "⚠️ समूह गतिविधि संबंधी सूचना",
    "",
    mentionText,
    "",
    "आप पिछले 5 दिनों से इस समूह में सक्रिय नहीं दिखे हैं। कृपया समूह में भाग लें या किसी प्रशासक से संपर्क करें।",
    "",
    "समूह में सक्रिय रहने के लिए धन्यवाद।"
  ].join("\n");

  await sock.sendMessage(normalized, { text: message, mentions });
  await inactivityTracker.markWarned(normalized, selected.map(member => member.jid));
  return { warned: mentions.length };
}

async function removeInactiveMembersForPanel(groupJid, participantJids) {
  const sock = getConnectedSocket();
  const { groupJid: normalized, metadata, selected } =
    await getSelectedInactiveMembers(sock, groupJid, participantJids);

  if (selected.some(member => !member.warnedAt)) {
    throw new Error("Removal se pehle selected members ko dashboard se warning bhejein.");
  }

  const botIds = getBotParticipantIds(sock);
  const botParticipant = metadata.participants?.find(participant =>
    botIds.some(id => [
      participant.id, participant.jid, participant.phoneNumber, participant.lid
    ].filter(Boolean).map(normalizeMemberJid).includes(id))
  );
  if (!participantIsAdmin(botParticipant)) {
    throw new Error("Inactive members ko remove karne ke liye bot ko group admin banana hoga.");
  }

  const requested = selected.map(member => member.actionJid || member.jid);
  const results = await sock.groupParticipantsUpdate(normalized, requested, "remove");
  const responseItems = Array.isArray(results) ? results : [];
  return {
    results: requested.map((requestedJid, index) => {
      const item = responseItems.find(candidate =>
        normalizeMemberJid(candidate.jid) === normalizeMemberJid(requestedJid)
      ) || responseItems[index];
      const status = String(item?.status || "");
      return {
        jid: normalizeMemberJid(item?.jid || requestedJid),
        status,
        success: status === "200"
      };
    })
  };
}

process.on("SIGINT", () => {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  console.log("\\nFALCON MD stopped.");
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  process.exit(0);
});

const isMainFile =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainFile) {
  Promise.resolve().then(async () => {
    await loadControlSettings();
    inactivityTracker = new InactivityTracker(path.join(DATA_DIR, "inactivity.json"));
    await inactivityTracker.load();
    const tokenFile = path.join(DATA_DIR, "control-panel-token");
    let firstDashboardSetup = false;
    try {
      await readFile(tokenFile, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") firstDashboardSetup = true;
      else throw error;
    }
    const token = await loadOrCreateControlToken(tokenFile);
    const port = Number(process.env.PORT || process.env.CONTROL_PANEL_PORT || 8787);
    await startControlPanel({
      token,
      port,
      getSettings: getControlSettings,
      updateSettings: updateControlSettings,
      getInactiveGroups: getInactiveGroupsForPanel,
      getInactiveMembers: getInactiveMembersForPanel,
      warnInactiveMembers: warnInactiveMembersForPanel,
      removeInactiveMembers: removeInactiveMembersForPanel
    });
    console.log("\\n🌐 FALCON MD Control Panel: port " + port);
    console.log(process.env.RENDER_EXTERNAL_URL
      ? "🌐 Dashboard URL: " + process.env.RENDER_EXTERNAL_URL
      : "Open Codespaces Ports tab and forward port " + port + ".");
    if (firstDashboardSetup) {
      console.log("First-time Chrome dashboard code (keep private): " + token);
    } else {
      console.log("Chrome dashboard access is already saved. Open port 8787 from your remembered Chrome profile.");
    }
    await connectToWhatsApp({ token, port });
  }).catch(error => {
    console.error("FALCON MD could not start:", error);
    process.exitCode = 1;
  });
}
