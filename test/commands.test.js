import test from "node:test";
import assert from "node:assert/strict";
import {
  handleMessage,
  getCommandNames,
  matchAutoReply,
  getAutoReplyResult
} from "../src/commands.js";

const activeAutoReply = {
  features: { autoreply: true },
  autoReplyAll: true,
  autoReplyDefault: "Thanks for messaging us. We will reply soon."
};

test("menu command lists the FALCON MD demo commands", () => {
  const result = handleMessage("menu");
  assert.match(result, /FALCON MD/);
  assert.match(result, /features/);
  assert.match(result, /autoreply/);
  assert.match(result, /replytest/);
});

test("hi, hello, start and menu open the premium menu card", () => {
  for (const command of ["hi", "hii", "hey", "hello", "start", "menu", "mainmenu"]) {
    const result = handleMessage(command, { whatsappRuntime: true, botMode: "PUBLIC" });
    assert.match(result, /FALCON MD/);
    assert.match(result, /PREMIUM CONTROL/);
    assert.match(result, /GROUP CONTROL/);
    assert.match(result, /BOT SETTINGS/);
    assert.match(result, /MODE: PUBLIC/);
  }
});

test("premium menu sections show their own command cards", () => {
  assert.match(handleMessage("groupmenu"), /GROUP CONTROL/);
  assert.match(handleMessage("toolsmenu"), /EXTRA TOOLS/);
  assert.match(handleMessage("ownermenu"), /OWNER CONTROL/);
});

test("commands are case-insensitive and ignore surrounding spaces", () => {
  assert.match(handleMessage("  PING  "), /Pong!/);
});

test("help explains prefix-free command use", () => {
  assert.match(handleMessage("help"), /without a dot/i);
});

test("botname command reads the configured local bot name", () => {
  assert.match(handleMessage("BOTNAME", { botName: "PRADEEP KMT" }), /PRADEEP KMT/);
  assert.match(handleMessage("botname"), /FALCON MD/);
});

test("WhatsApp runtime reflects the live connection in menu and status commands", () => {
  const runtime = {
    whatsappRuntime: true,
    botName: "FALCON MD",
    ownerName: "Bot Owner"
  };
  assert.match(handleMessage("menu", runtime), /FALCON MD is connected/i);
  assert.match(handleMessage("menu", runtime), /MODE: PRIVATE/i);
  assert.match(handleMessage("ping", runtime), /connected to WhatsApp/i);
  assert.match(handleMessage("about", runtime), /WhatsApp-linked command bot/i);
  assert.match(handleMessage("botname", runtime), /server setting/i);
  assert.match(handleMessage("owner", runtime), /server setting/i);
});

test("features command lists six browser-local feature settings", () => {
  const result = handleMessage("features", { features: { welcome: true, aichat: true } });
  assert.match(result, /Group Welcome: ON/);
  assert.match(result, /AI Chat: ON/);
  assert.match(result, /Anti-Link: OFF/);
  assert.match(result, /browser-only/i);
});

test("feature commands reflect local preview switches only", () => {
  assert.match(handleMessage("antilink", { features: { antilink: true } }), /preview is ON/i);
  assert.match(handleMessage("admin", { features: { admin: false } }), /preview is OFF/i);
  assert.match(handleMessage("sticker"), /preview is OFF/i);
  assert.match(handleMessage("aichat", { features: { aichat: true } }), /no WhatsApp action/i);
});

test("auto reply matcher finds the first case-insensitive trigger", () => {
  const rules = [
    { trigger: "hello", reply: "Hi there!" },
    { trigger: "price", reply: "Please contact us." }
  ];
  assert.equal(matchAutoReply("HELLO everyone", rules), "Hi there!");
  assert.equal(matchAutoReply("what is the PRICE?", rules), "Please contact us.");
  assert.equal(matchAutoReply("goodbye", rules), null);
});

test("auto reply matcher safely handles empty input and bad rules", () => {
  assert.equal(matchAutoReply("", [{ trigger: "hello", reply: "Hi" }]), null);
  assert.equal(matchAutoReply("hello", null), null);
  assert.equal(matchAutoReply("hello", [{ trigger: "", reply: "Hi" }]), null);
});

test("reply-to-every-message uses the default for messages without a matching trigger", () => {
  const result = getAutoReplyResult("Can somebody help me?", activeAutoReply);
  assert.deepEqual(result, {
    reply: "Thanks for messaging us. We will reply soon.",
    source: "default"
  });
});

test("a matching custom trigger takes priority over the all-message default", () => {
  const settings = {
    ...activeAutoReply,
    autoReplyRules: [{ trigger: "hours", reply: "We are open 9 to 5." }]
  };
  assert.deepEqual(getAutoReplyResult("What are your HOURS?", settings), {
    reply: "We are open 9 to 5.",
    source: "rule"
  });
});

test("all-message default does not run when its switch or Auto Reply feature is off", () => {
  assert.equal(getAutoReplyResult("any message", { ...activeAutoReply, autoReplyAll: false }), null);
  assert.equal(getAutoReplyResult("any message", {
    ...activeAutoReply,
    features: { autoreply: false }
  }), null);
  assert.equal(getAutoReplyResult("any message", { ...activeAutoReply, autoReplyDefault: " " }), null);
});

test("autoreply command lists saved rules and the all-message default", () => {
  const result = handleMessage("autoreply", {
    ...activeAutoReply,
    autoReplyRules: [{ trigger: "hello", reply: "Hi there!" }]
  });
  assert.match(result, /Auto Reply preview is ON/);
  assert.match(result, /Reply to every message: ON/);
  assert.match(result, /Saved trigger rules: 1/);
  assert.match(result, /hello/);
  assert.match(result, /not sent to WhatsApp/i);
});

test("replytest command previews a default reply when no trigger matches", () => {
  const result = handleMessage("replytest no trigger in this message", activeAutoReply);
  assert.match(result, /DEFAULT REPLY TO EVERY MESSAGE/);
  assert.match(result, /Thanks for messaging us/);
  assert.match(result, /Nothing was sent to WhatsApp/);
});

test("replytest command uses matching trigger reply before the default", () => {
  const settings = {
    ...activeAutoReply,
    autoReplyRules: [{ trigger: "hours", reply: "We are open 9 to 5." }]
  };
  assert.match(handleMessage("replytest what are your HOURS?", settings), /MATCHED TRIGGER REPLY/);
  assert.match(handleMessage("replytest what are your HOURS?", settings), /We are open 9 to 5/);
});

test("replytest command reports when all-message mode is disabled", () => {
  const settings = { ...activeAutoReply, autoReplyAll: false };
  assert.match(handleMessage("replytest no matching text", settings), /Turn on Reply to every message/i);
  assert.match(handleMessage("replytest", settings), /Usage:/);
});

test("owner command uses the local owner setting", () => {
  assert.match(handleMessage("owner", { ownerName: "Demo Owner" }), /Demo Owner/);
  assert.match(handleMessage("owner"), /not configured/i);
});

test("about command uses the configured bot display name", () => {
  assert.match(handleMessage("about", { botName: "Falcon Test" }), /Falcon Test/);
});

test("welcome command previews a configured template without sending it", () => {
  const result = handleMessage("welcome", {
    welcomeMessage: "Welcome {name} to {group}!",
    features: { welcome: true }
  });
  assert.match(result, /preview is ON/i);
  assert.match(result, /Welcome \{name\} to \{group\}!/);
  assert.match(result, /not sent to WhatsApp/i);
});

test("unknown and empty messages do not produce a command response", () => {
  assert.equal(handleMessage("unknown-command"), null);
  assert.equal(handleMessage("  "), null);
  assert.equal(handleMessage(null), null);
});

test("known command list includes botname and replytest without duplicates", () => {
  const names = getCommandNames();
  assert.ok(names.includes("menu"));
  assert.ok(names.includes("ping"));
  assert.ok(names.includes("botname"));
  assert.ok(names.includes("replytest"));
  assert.equal(names.filter(name => name === "autoreply").length, 1);
});
