const FORCED_SESSION_REFRESH = /await\s+assertSessions\(\s*lids\s*,\s*true\s*\)\s*;/g;
const NORMAL_SESSION_CHECK = /await\s+assertSessions\(\s*lids\s*\)\s*;/g;

/**
 * Baileys 7.1.1 force-refreshes every LID session whenever group/device
 * discovery runs. That can replace existing primary-device sessions and
 * cause later group sender-key decryption failures. Keep the validation
 * step, but only fetch sessions that are missing.
 */
export function patchBaileysLidSessionRefresh(source) {
  if (typeof source !== "string") {
    throw new TypeError("Baileys source must be a string.");
  }

  const forcedMatches = [...source.matchAll(FORCED_SESSION_REFRESH)];
  if (forcedMatches.length === 1) {
    return {
      source: source.replace(FORCED_SESSION_REFRESH, "await assertSessions(lids);"),
      changed: true
    };
  }

  if (forcedMatches.length === 0 && NORMAL_SESSION_CHECK.test(source)) {
    return { source, changed: false };
  }

  throw new Error(
    "Baileys session-refresh code did not match the expected 7.1.1 layout. " +
    "The safety patch was not applied; check the installed Baileys version before starting FALCON."
  );
}
