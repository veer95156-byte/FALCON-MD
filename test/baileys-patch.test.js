import test from "node:test";
import assert from "node:assert/strict";
import {
  patchBaileysLidMappingSource,
  patchBaileysMessagesSendSource
} from "../src/baileys-patch.js";

const lidMappingFixture = [
  "import { LRUCache } from 'lru-cache';",
  "import { isHostedPnUser, isLidUser, isPnUser, jidDecode } from '../WABinary.js';",
  "export class LIDMappingStore {",
  "  constructor(keys, logger, pnToLIDFunc) {",
  "    this.keys = keys;",
  "    this.pnToLIDFunc = pnToLIDFunc;",
  "    this.logger = logger;",
  "  }",
  "  async storeLIDPNMappings(pairs) {",
  "    if (pairs.length === 0) return;",
  "    const validatedPairs = [];",
  "    if (validatedPairs.length === 0) return;",
  "  }",
  "  async getLIDForPN(pn) {",
  "    return null;",
  "  }",
  "}"
].join("\\n");

const messagesSendFixture = [
  "const lidResults = result.list.filter(a => !!a.lid);",
  "if (lidResults.length > 0) {",
  "  logger.trace('Storing LID maps from device call');",
  "  await signalRepository.lidMapping.storeLIDPNMappings(lidResults.map(a => ({ lid: a.lid, pn: a.id })));",
  "  try {",
  "    const lids = lidResults.map(a => a.lid);",
  "    if (lids.length) await assertSessions(lids, true);",
  "  } catch (e) {",
  "    logger.warn({ e, count: lidResults.length }, 'failed to assert sessions for newly mapped LIDs');",
  "  }",
  "}",
  "const extracted = extractDeviceJids(result.list);"
].join("\\n");

test("patches LID mapping store to report only new mappings under a mutex", () => {
  const result = patchBaileysLidMappingSource(lidMappingFixture);
  assert.equal(result.changed, true);
  assert.match(result.source, /makeMutex/);
  assert.match(result.source, /this\\.storeMutex\\.mutex/);
  assert.match(result.source, /return Object\\.entries\\(pairMap\\)\\.map/);
});

test("patches device refresh so only newly mapped LIDs are force-refreshed", () => {
  const result = patchBaileysMessagesSendSource(messagesSendFixture);
  assert.equal(result.changed, true);
  assert.match(result.source, /const newLidUsers = new Set/);
  assert.match(result.source, /assertSessions\\(newLids, true\\)/);
  assert.match(result.source, /assertSessions\\(knownLids\\)/);
  assert.doesNotMatch(result.source, /assertSessions\\(lids, true\\)/);
});

test("both patches are idempotent", () => {
  const lid = patchBaileysLidMappingSource(lidMappingFixture);
  const lidAgain = patchBaileysLidMappingSource(lid.source);
  assert.equal(lidAgain.changed, false);

  const send = patchBaileysMessagesSendSource(messagesSendFixture);
  const sendAgain = patchBaileysMessagesSendSource(send.source);
  assert.equal(sendAgain.changed, false);
});

test("refuses to patch an unknown Baileys messages-send layout", () => {
  assert.throws(
    () => patchBaileysMessagesSendSource("const extracted = extractDeviceJids(result);"),
    /did not match the expected 7\\.1\\.1 layout/
  );
});
