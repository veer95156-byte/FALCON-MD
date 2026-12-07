const MESSAGE_WRAPPERS = [
  "ephemeralMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "documentWithCaptionMessage",
  "deviceSentMessage",
  "editedMessage"
];

export function unwrapMessageContent(message = {}) {
  let content = message;
  for (let depth = 0; depth < 8; depth++) {
    const wrapperKey = MESSAGE_WRAPPERS.find(key => content?.[key]?.message);
    if (!wrapperKey) break;
    content = content[wrapperKey].message;
  }
  return content || {};
}

export function extractMessageText(message = {}) {
  const content = unwrapMessageContent(message);
  const candidates = [
    content.conversation,
    content.extendedTextMessage?.text,
    content.imageMessage?.caption,
    content.videoMessage?.caption,
    content.documentMessage?.caption,
    content.documentWithCaptionMessage?.message?.documentMessage?.caption
  ];
  const text = candidates.find(value => typeof value === "string" && value.trim());
  return text ? text.trim() : "";
}

const URL_CANDIDATE = /(?:https?:\/\/|www\.)[^\s<>"']+|(?<![@\w])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"']*)?/gi;

export function containsLink(value) {
  const text = String(value ?? "");
  const candidates = text.match(URL_CANDIDATE) || [];

  return candidates.some(candidate => {
    const cleaned = candidate.replace(/[.,!?;:)}\]]+$/g, "");
    const normalized = /^https?:\/\//i.test(cleaned)
      ? cleaned
      : "https://" + cleaned.replace(/^www\./i, "www.");
    try {
      const url = new URL(normalized);
      return Boolean(url.hostname.includes(".") && url.hostname.length <= 253);
    } catch {
      return false;
    }
  });
}
