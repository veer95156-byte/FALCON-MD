import test from "node:test";
import assert from "node:assert/strict";
import { patchBaileysLidSessionRefresh } from "../src/baileys-patch.js";

test("stops repeatedly force-refreshing every mapped LID session", () => {
  const input = [
    "if (lidResults.length > 0) {",
    "  const lids = lidResults.map(a => a.lid);",
    "  await assertSessions(lids, true);",
    "}"
  ].join("\n");

  const result = patchBaileysLidSessionRefresh(input);
  assert.equal(result.changed, true);
  assert.match(result.source, /await assertSessions\(lids\);/);
  assert.doesNotMatch(result.source, /await assertSessions\(lids, true\);/);
});

test("is safe to run again after the patch has been applied", () => {
  const input = "await assertSessions(lids);";
  const result = patchBaileysLidSessionRefresh(input);
  assert.equal(result.changed, false);
  assert.equal(result.source, input);
});

test("refuses to silently patch an unknown Baileys code layout", () => {
  assert.throws(
    () => patchBaileysLidSessionRefresh("await assertSessions(allUsers, true);"),
    /did not match the expected 7\.1\.1 layout/
  );
});
