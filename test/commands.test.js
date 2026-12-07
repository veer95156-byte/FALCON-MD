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

test("main menu lists only supported low-automation live commands", () => {
  const result = handleMessage("menu", { whatsappRuntime: true, botMode: "PRIVATE" });
  assert.match(result, /FALCON MD/);
  assert.match(result, /PRIVATE ONLY/);
  assert.match(result, /safety/);
  assert.doesNotMatch(result, /antilink on|aichat|autoreply|replytest|sticker/i);
});

test("shortcuts map to their full command responses", () => {
  const pairs = [
    ["m", "menu"], ["g", "groupmenu"], ["t", "toolsmenu"],
    ["o", "ownermenu"], ["h", "help"], ["p", "ping"],
    ["a", "about"], ["bn", "botname"], ["ow", "owner"],
    ["f", "features"], ["s", "safety"]
  ];
  for (const [shortcut, full] of pairs) {
    assert.equal(
      handleMessage(shortcut, { whatsappRuntime: true, botMode: "PRIVATE", botName: "FALCON MD" }),
      handleMessage(full, { whatsappRuntime: true, botMode: "PRIVATE", botName: "FALCON MD" }),
      shortcut + " should match " + full
    );
  }
});

test("greetings open the premium menu card", () => {
  for (const command of ["hi", "hii", "hey", "hello", "start", "menu", "mainmenu"]) {
    const result = handleMessage(command, { whatsappRuntime: true, botMode: "PRIVATE" });
    assert.match(result, /FALCON MD/);
    assert.match(result, /OWNER CONTROL/);
    assert.match(result, /MODE: PRIVATE/);
  }
});

test("safe status submenus do not advertise automatic actions", () => {
  assert.match(handleMessage("groupmenu"), /Automatic group moderation: DISABLED/);
  assert.match(handleMessage("toolsmenu"), /browser preview only/);
  assert.match(handleMessage("ownermenu"), /PUBLIC mode is disabled/i);
});

test("commands are case-insensitive and ignore surrounding spaces", () => {
  assert.match(handleMessage("  PING  "), /Pong!/);
});

test("help explains prefix-free use and live limitations", () => {
  assert.match(handleMessage("help"), /without a dot or prefix/i);
  assert.match(handleMessage("help"), /disabled in WhatsApp/i);
});

test("runtime ping and bot details identify live owner-only mode", () => {
  const runtime = { whatsappRuntime: true, botName: "FALCON MD", ownerName: "Bot Owner", botMode: "PRIVATE" };
  assert.match(handleMessage("ping", runtime), /connected to WhatsApp/i);
  assert.match(handleMessage("about", runtime), /owner-controlled WhatsApp command bot/i);
  assert.match(handleMessage("owner", runtime), /server setting/i);
  assert.match(handleMessage("safety", runtime), /Automatic replies: OFF/);
  assert.match(handleMessage("safety", runtime), /cannot guarantee/i);
});

test("runtime feature report does not advertise dashboard switches as live", () => {
  const result = handleMessage("features", { whatsappRuntime: true });
  assert.match(result, /Anti-Link deletion: OFF/);
  assert.match(result, /Automatic replies: OFF/);
  assert.doesNotMatch(result, /preview is ON/i);
});

test("browser-only feature commands remain clearly labeled as previews", () => {
  assert.match(handleMessage("antilink", { features: { antilink: true } }), /browser preview is ON/i);
  assert.match(handleMessage("admin", { features: { admin: false } }), /browser preview is OFF/i);
  assert.match(handleMessage("sticker"), /browser preview is OFF/i);
  assert.match(handleMessage("aichat", { features: { aichat: true } }), /does not perform a WhatsApp action/i);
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

test("browser reply-to-every-message preview uses its saved default", () => {
  assert.deepEqual(getAutoReplyResult("Can somebody help me?", activeAutoReply), {
    reply: "Thanks for messaging us. We will reply soon.",
    source: "default"
  });
});

test("matching browser trigger rule takes priority over the default", () => {
  const settings = {
    ...activeAutoReply,
    autoReplyRules: [{ trigger: "hours", reply: "We are open 9 to 5." }]
  };
  assert.deepEqual(getAutoReplyResult("What are your HOURS?", settings), {
    reply: "We are open 9 to 5.",
    source: "rule"
  });
});

test("browser auto reply preview stays disabled when either switch is off", () => {
  assert.equal(getAutoReplyResult("any message", { ...activeAutoReply, autoReplyAll: false }), null);
  assert.equal(getAutoReplyResult("any message", { ...activeAutoReply, features: { autoreply: false } }), null);
  assert.equal(getAutoReplyResult("any message", { ...activeAutoReply, autoReplyDefault: " " }), null);
});

test("autoreply and replytest outputs explicitly say browser preview only", () => {
  const result = handleMessage("autoreply", {
    ...activeAutoReply,
    autoReplyRules: [{ trigger: "hello", reply: "Hi there!" }]
  });
  assert.match(result, /browser preview is ON/i);
  assert.match(result, /not sent to WhatsApp/i);
  assert.match(handleMessage("replytest no trigger in this message", activeAutoReply), /Preview only/i);
});

test("welcome command previews a template without sending it", () => {
  const result = handleMessage("welcome", {
    welcomeMessage: "Welcome {name} to {group}!",
    features: { welcome: true }
  });
  assert.match(result, /browser preview is ON/i);
  assert.match(result, /not sent to WhatsApp/i);
});

test("unknown and empty messages do not produce a command response", () => {
  assert.equal(handleMessage("unknown-command"), null);
  assert.equal(handleMessage("  "), null);
  assert.equal(handleMessage(null), null);
});

test("known command list contains supported commands without duplicates", () => {
  const names = getCommandNames();
  assert.ok(names.includes("menu"));
  assert.ok(names.includes("ping"));
  assert.ok(names.includes("safety"));
  assert.equal(names.filter(name => name === "autoreply").length, 1);
});
