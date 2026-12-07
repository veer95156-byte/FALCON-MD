import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  InactivityTracker,
  INACTIVE_AFTER_MS,
  canonicalParticipantJid
} from "../src/inactivity.js";

test("five-day inactivity list excludes admins and active members", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-inactivity-"));
  let now = 1_800_000_000_000;
  const tracker = new InactivityTracker(path.join(directory, "inactivity.json"), () => now);
  const metadata = {
    id: "120363000000000000@g.us",
    subject: "Test Group",
    participants: [
      { id: "919000000001@s.whatsapp.net", admin: null, notify: "Inactive Member" },
      { id: "919000000002@s.whatsapp.net", admin: null, notify: "Active Member" },
      { id: "919000000003@s.whatsapp.net", admin: "admin", notify: "Group Admin" }
    ]
  };

  try {
    await tracker.beginMonitoring({ [metadata.id]: metadata });
    now += INACTIVE_AFTER_MS + 1000;
    await tracker.recordMessage(metadata.id, ["919000000002@s.whatsapp.net"], "Active Member");

    const inactive = await tracker.listInactiveMembers(metadata, []);
    assert.equal(inactive.length, 1);
    assert.equal(inactive[0].jid, "919000000001@s.whatsapp.net");
    assert.equal(inactive[0].inactiveDays, 5);
    assert.equal(inactive[0].warnedAt, null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("new members start their inactivity clock when they join", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-inactivity-"));
  let now = 1_800_000_000_000;
  const tracker = new InactivityTracker(path.join(directory, "inactivity.json"), () => now);
  const groupJid = "120363000000000000@g.us";

  try {
    await tracker.beginMonitoring({
      [groupJid]: { id: groupJid, subject: "Test Group", participants: [] }
    });
    now += INACTIVE_AFTER_MS + 1000;
    await tracker.recordParticipantUpdate({
      id: groupJid,
      action: "add",
      participants: ["919000000004@s.whatsapp.net"]
    });

    const metadata = {
      id: groupJid,
      subject: "Test Group",
      participants: [{ id: "919000000004@s.whatsapp.net", admin: null }]
    };
    assert.deepEqual(await tracker.listInactiveMembers(metadata, []), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("extended tracking downtime resets existing activity baselines", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-inactivity-"));
  let now = 1_800_000_000_000;
  const tracker = new InactivityTracker(path.join(directory, "inactivity.json"), () => now);
  const groupJid = "120363000000000000@g.us";
  const metadata = {
    id: groupJid,
    subject: "Test Group",
    participants: [{ id: "919000000005@s.whatsapp.net", admin: null }]
  };

  try {
    const first = await tracker.beginMonitoring({ [groupJid]: metadata });
    assert.equal(first.resetAfterDowntime, false);
    now += 6 * 60 * 1000;
    const second = await tracker.beginMonitoring({ [groupJid]: metadata });
    assert.equal(second.resetAfterDowntime, true);
    now += INACTIVE_AFTER_MS - 1000;
    assert.deepEqual(await tracker.listInactiveMembers(metadata, []), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("participant canonical ID prefers the phone-number JID", () => {
  assert.equal(
    canonicalParticipantJid({
      id: "12345@lid",
      phoneNumber: "919000000006@s.whatsapp.net"
    }),
    "919000000006@s.whatsapp.net"
  );
});

test("phone and LID aliases share activity and unverified roles are not listed", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-inactivity-"));
  let now = 1_800_000_000_000;
  const tracker = new InactivityTracker(path.join(directory, "inactivity.json"), () => now);
  const groupJid = "120363000000000000@g.us";
  const phoneJid = "919000000007@s.whatsapp.net";
  const lidJid = "123456789012345@lid";
  const metadata = {
    id: groupJid,
    subject: "Test Group",
    participants: [
      { id: lidJid, phoneNumber: phoneJid, admin: null, notify: "Member" },
      { id: "919000000008@s.whatsapp.net", notify: "Unverified Role" }
    ]
  };

  try {
    await tracker.beginMonitoring({ [groupJid]: metadata });
    now += INACTIVE_AFTER_MS + 1000;
    await tracker.recordMessage(groupJid, [phoneJid, lidJid], "Member");
    const inactive = await tracker.listInactiveMembers(metadata, []);
    assert.deepEqual(inactive, []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("heartbeat resets activity baselines after a long pause", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "falcon-inactivity-"));
  let now = 1_800_000_000_000;
  const tracker = new InactivityTracker(path.join(directory, "inactivity.json"), () => now);
  const groupJid = "120363000000000000@g.us";
  const metadata = {
    id: groupJid,
    subject: "Test Group",
    participants: [{ id: "919000000009@s.whatsapp.net", admin: null }]
  };

  try {
    await tracker.beginMonitoring({ [groupJid]: metadata });
    now += 6 * 60 * 1000;
    const heartbeat = await tracker.heartbeat();
    assert.equal(heartbeat.resetAfterDowntime, true);
    now += INACTIVE_AFTER_MS - 1000;
    assert.deepEqual(await tracker.listInactiveMembers(metadata, []), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
