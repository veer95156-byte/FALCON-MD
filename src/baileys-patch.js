const IMPORT_LINE = "import { makeMutex } from '../Utils/make-mutex.js';";

const LID_MAPPING_METHOD = String.raw`async storeLIDPNMappings(pairs) {
  if (pairs.length === 0) return [];

  const validatedPairs = [];
  for (const { lid, pn } of pairs) {
    if (!((isLidUser(lid) && isPnUser(pn)) || (isPnUser(lid) && isLidUser(pn)))) {
      this.logger.warn('Invalid LID-PN mapping: ' + lid + ', ' + pn);
      continue;
    }

    const lidDecoded = jidDecode(lid);
    const pnDecoded = jidDecode(pn);
    if (!lidDecoded || !pnDecoded) continue;

    validatedPairs.push({ pnUser: pnDecoded.user, lidUser: lidDecoded.user });
  }

  if (validatedPairs.length === 0) return [];

  // Fast path: known cached mappings must not queue behind a slow database write.
  if (validatedPairs.every(({ pnUser, lidUser }) => this.mappingCache.get('pn:' + pnUser) === lidUser)) {
    return [];
  }

  return this.storeMutex.mutex(async () => {
    const cacheMissSet = new Set();
    const existingMappings = new Map();

    for (const { pnUser } of validatedPairs) {
      const cached = this.mappingCache.get('pn:' + pnUser);
      if (cached) {
        existingMappings.set(pnUser, cached);
      } else {
        cacheMissSet.add(pnUser);
      }
    }

    if (cacheMissSet.size > 0) {
      const cacheMisses = [...cacheMissSet];
      this.logger.trace('Batch fetching ' + cacheMisses.length + ' LID mappings from database');
      const stored = await this.keys.get('lid-mapping', cacheMisses);

      for (const pnUser of cacheMisses) {
        const existingLidUser = stored[pnUser];
        if (existingLidUser) {
          existingMappings.set(pnUser, existingLidUser);
          this.mappingCache.set('pn:' + pnUser, existingLidUser);
          this.mappingCache.set('lid:' + existingLidUser, pnUser);
        }
      }
    }

    const pairMap = {};
    for (const { pnUser, lidUser } of validatedPairs) {
      const existingLidUser = existingMappings.get(pnUser);
      if (existingLidUser === lidUser) {
        this.logger.debug({ pnUser, lidUser }, 'LID mapping already exists, skipping');
        continue;
      }

      pairMap[pnUser] = lidUser;
    }

    if (Object.keys(pairMap).length === 0) return [];

    this.logger.trace({ pairMap }, 'Storing ' + Object.keys(pairMap).length + ' pn mappings');

    const batchData = {};
    for (const [pnUser, lidUser] of Object.entries(pairMap)) {
      batchData[pnUser] = lidUser;
      batchData[lidUser + '_reverse'] = pnUser;
    }

    await this.keys.transaction(async () => {
      await this.keys.set({ 'lid-mapping': batchData });
    }, 'lid-mapping');

    // Update cache only after the database write succeeds.
    for (const [pnUser, lidUser] of Object.entries(pairMap)) {
      this.mappingCache.set('pn:' + pnUser, lidUser);
      this.mappingCache.set('lid:' + lidUser, pnUser);
    }

    return Object.entries(pairMap).map(([pnUser, lidUser]) => ({ pnUser, lidUser }));
  });
}`;

function indentBlock(value, indent) {
  return value.split("\\n").map(line => indent + line).join("\\n");
}

export function patchBaileysLidMappingSource(source) {
  if (typeof source !== "string") throw new TypeError("Baileys LID mapping source must be a string.");
  let output = source;
  let changed = false;

  if (!output.includes(IMPORT_LINE)) {
    const importPattern = /import \\{ LRUCache \\} from 'lru-cache';?\\r?\\n/;
    if (!importPattern.test(output)) {
      throw new Error("Baileys LID mapping imports did not match the expected 7.1.1 layout.");
    }
    output = output.replace(importPattern, match => match + IMPORT_LINE + "\\n");
    changed = true;
  }

  if (!output.includes("this.storeMutex = makeMutex();")) {
    const constructorMarker = "this.logger = logger;";
    const constructorCount = output.split(constructorMarker).length - 1;
    if (constructorCount !== 1) {
      throw new Error("Baileys LID mapping constructor did not match the expected 7.1.1 layout.");
    }
    output = output.replace(constructorMarker, constructorMarker + "\\n        this.storeMutex = makeMutex();");
    changed = true;
  }

  if (!output.includes("return Object.entries(pairMap).map(([pnUser, lidUser]) => ({ pnUser, lidUser }));")) {
    const methodMarker = "async storeLIDPNMappings(pairs) {";
    const nextMethodMarker = "async getLIDForPN(pn) {";
    const methodStart = output.indexOf(methodMarker);
    const nextMethod = methodStart >= 0 ? output.indexOf(nextMethodMarker, methodStart) : -1;
    if (methodStart < 0 || nextMethod < 0) {
      throw new Error("Baileys LID mapping method did not match the expected 7.1.1 layout.");
    }
    const lineStart = output.lastIndexOf("\\n", methodStart) + 1;
    const nextLineStart = output.lastIndexOf("\\n", nextMethod) + 1;
    const indent = output.slice(lineStart, methodStart);
    output = output.slice(0, lineStart) +
      indentBlock(LID_MAPPING_METHOD, indent) + "\\n\\n" +
      output.slice(nextLineStart);
    changed = true;
  }

  return { source: output, changed };
}

export function patchBaileysMessagesSendSource(source) {
  if (typeof source !== "string") throw new TypeError("Baileys messages-send source must be a string.");
  if (source.includes("const newLidUsers = new Set(stored.map(p => p.lidUser));")) {
    return { source, changed: false };
  }

  const extractedAt = source.indexOf("const extracted = extractDeviceJids");
  const lidResultsAt = source.indexOf("const lidResults = result.list.filter(a => !!a.lid)");
  const blockAt = lidResultsAt >= 0 ? source.indexOf("if (lidResults.length > 0) {", lidResultsAt) : -1;
  if (lidResultsAt < 0 || blockAt < 0 || extractedAt < blockAt) {
    throw new Error("Baileys LID device-refresh block did not match the expected 7.1.1 layout.");
  }

  const lineStart = source.lastIndexOf("\\n", blockAt) + 1;
  const indent = source.slice(lineStart, blockAt);
  const replacement = [
    "if (lidResults.length > 0) {",
    "  logger.trace('Storing LID maps from device call');",
    "  const stored = await signalRepository.lidMapping.storeLIDPNMappings(",
    "    lidResults.map(a => ({ lid: a.lid, pn: a.id }))",
    "  );",
    "  const newLidUsers = new Set(stored.map(p => p.lidUser));",
    "  const isNewlyMapped = lid => newLidUsers.has(jidDecode(lid)?.user ?? '');",
    "  const lids = lidResults.map(a => a.lid);",
    "  const newLids = lids.filter(isNewlyMapped);",
    "  const knownLids = lids.filter(lid => !isNewlyMapped(lid));",
    "",
    "  // Only new identities need a forced session refresh. Recreating every known",
    "  // LID session repeatedly can break the sender-key sessions used by groups.",
    "  if (newLids.length) {",
    "    try {",
    "      await assertSessions(newLids, true);",
    "    } catch (err) {",
    "      logger.warn({ err, count: newLids.length }, 'failed to assert sessions for newly mapped LIDs');",
    "    }",
    "  }",
    "",
    "  if (knownLids.length) {",
    "    try {",
    "      await assertSessions(knownLids);",
    "    } catch (err) {",
    "      logger.warn({ err, count: knownLids.length }, 'failed to assert sessions for known LIDs');",
    "    }",
    "  }",
    "}"
  ].join("\\n");

  return {
    source: source.slice(0, lineStart) + indentBlock(replacement, indent) +
      "\\n" + indent + source.slice(extractedAt),
    changed: true
  };
}
