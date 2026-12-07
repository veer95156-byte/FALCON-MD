import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const INACTIVE_AFTER_MS = 5 * 24 * 60 * 60 * 1000;
const EMPTY_STORE = () => ({ version: 1, groups: {} });

export function normalizeMemberJid(value) {
  return String(value ?? "").replace(/:\\d+@/, "@").trim().toLowerCase();
}

export function participantJidAliases(participant) {
  return [...new Set([
    participant?.phoneNumber,
    participant?.id,
    participant?.jid,
    participant?.lid
  ]
    .filter(value => typeof value === "string" && value.includes("@"))
    .map(normalizeMemberJid))];
}

export function canonicalParticipantJid(participant) {
  const candidates = participantJidAliases(participant);
  return candidates.find(value => value.endsWith("@s.whatsapp.net")) ||
    candidates.find(value => value.endsWith("@lid")) ||
    candidates[0] ||
    null;
}

export class InactivityTracker {
  constructor(filePath, now = () => Date.now()) {
    this.filePath = filePath;
    this.now = now;
    this.data = EMPTY_STORE();
    this.loaded = false;
    this.writeQueue = Promise.resolve();
  }

  async load() {
    if (this.loaded) return;
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const parsed = JSON.parse(await readFile(this.filePath, "utf8"));
      if (parsed && parsed.version === 1 && parsed.groups && typeof parsed.groups === "object") {
        this.data = parsed;
      }
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
    this.loaded = true;
    await this.save();
  }

  async save() {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      await writeFile(this.filePath, snapshot, { encoding: "utf8", mode: 0o600 });
    });
    return this.writeQueue;
  }

  async seedGroup(metadata) {
    await this.load();
    const now = this.now();
    const groupJid = normalizeMemberJid(metadata?.id);
    if (!groupJid.endsWith("@g.us")) return;
    const group = this.data.groups[groupJid] ||= {
      subject: metadata.subject || groupJid,
      members: {}
    };
    group.subject = metadata.subject || group.subject || groupJid;

    for (const participant of metadata.participants || []) {
      const aliases = participantJidAliases(participant);
      if (!aliases.length) continue;
      const existingRecords = aliases.map(jid => group.members[jid]).filter(Boolean);
      const record = existingRecords.length
        ? existingRecords.reduce((latest, item) =>
            Number(item.lastActiveAt || 0) > Number(latest.lastActiveAt || 0) ? item : latest
          )
        : {
            lastActiveAt: now,
            firstTrackedAt: now,
            displayName: participant.notify || participant.name || participant.verifiedName || ""
          };
      for (const jid of aliases) group.members[jid] = { ...record };
    }

    await this.save();
  }

  async seedGroups(groups) {
    for (const metadata of Object.values(groups || {})) {
      await this.seedGroup(metadata);
    }
  }

  async beginMonitoring(groups) {
    await this.load();
    const now = this.now();
    const previousHeartbeat = Number(this.data.heartbeatAt || 0);
    const hadLongGap = previousHeartbeat > 0 && now - previousHeartbeat > 5 * 60 * 1000;

    if (hadLongGap) {
      for (const metadata of Object.values(groups || {})) {
        const groupJid = normalizeMemberJid(metadata?.id);
        if (!groupJid.endsWith("@g.us")) continue;
        const group = this.data.groups[groupJid] ||= {
          subject: metadata.subject || groupJid,
          members: {}
        };
        group.subject = metadata.subject || group.subject || groupJid;
        for (const participant of metadata.participants || []) {
          const aliases = participantJidAliases(participant);
          if (!aliases.length) continue;
          const existing = aliases.map(jid => group.members[jid]).find(Boolean) || {};
          const record = {
            ...existing,
            lastActiveAt: now,
            firstTrackedAt: existing.firstTrackedAt || now,
            displayName: existing.displayName || participant.notify || participant.name || ""
          };
          for (const jid of aliases) group.members[jid] = { ...record };
        }
      }
    }

    await this.seedGroups(groups);
    this.data.heartbeatAt = now;
    await this.save();
    return { resetAfterDowntime: hadLongGap };
  }

  async heartbeat() {
    await this.load();
    const now = this.now();
    const previousHeartbeat = Number(this.data.heartbeatAt || 0);
    const hadLongGap = previousHeartbeat > 0 && now - previousHeartbeat > 5 * 60 * 1000;

    if (hadLongGap) {
      for (const group of Object.values(this.data.groups || {})) {
        for (const member of Object.values(group.members || {})) {
          member.lastActiveAt = now;
          member.warnedAt = null;
        }
      }
    }

    this.data.heartbeatAt = now;
    await this.save();
    return { resetAfterDowntime: hadLongGap };
  }

  async recordMessage(groupJid, senderIds, pushName = "") {
    await this.load();
    const jid = normalizeMemberJid(groupJid);
    if (!jid.endsWith("@g.us")) return;
    const candidates = [...new Set((senderIds || [])
      .filter(value => typeof value === "string" && value.includes("@"))
      .map(normalizeMemberJid))];
    const memberJids = candidates.filter(value =>
      value.endsWith("@s.whatsapp.net") || value.endsWith("@lid")
    );
    if (!memberJids.length) return;

    const group = this.data.groups[jid] ||= { subject: jid, members: {} };
    const now = this.now();
    const existing = memberJids.map(memberJid => group.members[memberJid]).find(Boolean) || {};
    const record = {
      ...existing,
      lastActiveAt: now,
      firstTrackedAt: existing.firstTrackedAt || now,
      displayName: pushName || existing.displayName || ""
    };
    for (const memberJid of memberJids) group.members[memberJid] = { ...record };
    await this.save();
  }

  async recordParticipantUpdate(update) {
    await this.load();
    const groupJid = normalizeMemberJid(update?.id);
    if (!groupJid.endsWith("@g.us")) return;
    const group = this.data.groups[groupJid] ||= { subject: groupJid, members: {} };
    const now = this.now();

    if (update.action === "add") {
      for (const value of update.participants || []) {
        const participant = typeof value === "string" ? { id: value } : value;
        const aliases = participantJidAliases(participant);
        if (!aliases.length) continue;
        const record = {
          lastActiveAt: now,
          firstTrackedAt: now,
          displayName: participant.notify || participant.name || ""
        };
        for (const jid of aliases) group.members[jid] = { ...record };
      }
    }

    if (update.action === "remove" || update.action === "leave") {
      for (const value of update.participants || []) {
        const participant = typeof value === "string" ? { id: value } : value;
        for (const jid of participantJidAliases(participant)) delete group.members[jid];
      }
    }

    await this.save();
  }

  async listInactiveMembers(metadata, excludedJids = []) {
    await this.seedGroup(metadata);
    const groupJid = normalizeMemberJid(metadata.id);
    const group = this.data.groups[groupJid];
    const now = this.now();
    const excluded = new Set(excludedJids.map(normalizeMemberJid));

    const result = [];
    for (const participant of metadata.participants || []) {
      if (participant.admin === "admin" || participant.admin === "superadmin" ||
          participant.isAdmin === true || participant.isSuperAdmin === true) continue;
      const roleVerified = participant.admin === null ||
        typeof participant.admin === "string" ||
        typeof participant.isAdmin === "boolean" ||
        typeof participant.isSuperAdmin === "boolean";
      if (!roleVerified) continue;

      const aliases = participantJidAliases(participant);
      const jid = canonicalParticipantJid(participant);
      if (!jid || aliases.some(alias => excluded.has(alias))) continue;
      const records = aliases.map(alias => group.members[alias]).filter(Boolean);
      if (!records.length) continue;
      const record = records.reduce((latest, item) =>
        Number(item.lastActiveAt || 0) > Number(latest.lastActiveAt || 0) ? item : latest
      );
      const inactiveMs = now - Number(record.lastActiveAt || now);
      if (inactiveMs < INACTIVE_AFTER_MS) continue;

      const fallbackName = jid.split("@")[0].split(":")[0];
      const actionJid = normalizeMemberJid(participant.id || jid);
      result.push({
        jid,
        actionJid,
        mentionJid: actionJid,
        displayName: record.displayName || participant.notify || participant.name || fallbackName,
        lastActiveAt: record.lastActiveAt,
        inactiveDays: Math.floor(inactiveMs / (24 * 60 * 60 * 1000)),
        warnedAt: record.warnedAt || null,
        isAdmin: false
      });
    }

    return result.sort((a, b) => a.lastActiveAt - b.lastActiveAt);
  }

  async markWarned(groupJid, participantJids) {
    await this.load();
    const jid = normalizeMemberJid(groupJid);
    const group = this.data.groups[jid];
    if (!group) return;
    const now = this.now();
    for (const memberJid of participantJids.map(normalizeMemberJid)) {
      if (group.members[memberJid]) group.members[memberJid].warnedAt = now;
    }
    await this.save();
  }
}
