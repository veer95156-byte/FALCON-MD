import test from "node:test";
import assert from "node:assert/strict";
import { containsLink, extractMessageText, unwrapMessageContent } from "../src/anti-link.js";

test("detects full URLs, www links, bare domains, and WhatsApp invite links", () => {
  const examples = [
    "Open https://example.com/page",
    "Visit www.example.in",
    "Our website is example.co.in",
    "Join through chat.whatsapp.com/AbCd1234",
    "Contact through wa.me/919000000000",
    "Subdomain link: help.example.org"
  ];

  for (const example of examples) {
    assert.equal(containsLink(example), true, example);
  }
});

test("does not treat an email address or ordinary text as a link", () => {
  assert.equal(containsLink("Email me at hello@example.com"), false);
  assert.equal(containsLink("This is a normal group message."), false);
  assert.equal(containsLink("Please check the group rules"), false);
});

test("extracts link text from supported WhatsApp message wrappers", () => {
  const message = {
    ephemeralMessage: {
      message: {
        viewOnceMessageV2: {
          message: {
            extendedTextMessage: {
              text: "See https://example.com"
            }
          }
        }
      }
    }
  };

  assert.equal(extractMessageText(message), "See https://example.com");
  assert.equal(containsLink(extractMessageText(message)), true);
});

test("extracts captions from image and document messages", () => {
  assert.equal(
    extractMessageText({ imageMessage: { caption: "https://example.com/image" } }),
    "https://example.com/image"
  );
  assert.equal(
    extractMessageText({ documentWithCaptionMessage: {
      message: { documentMessage: { caption: "Visit example.org" } }
    } }),
    "Visit example.org"
  );
});

test("unwraps nested message content without throwing on missing content", () => {
  assert.deepEqual(unwrapMessageContent(null), {});
  assert.equal(extractMessageText({}), "");
});
