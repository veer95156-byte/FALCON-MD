import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "index.html");

export function createControlToken() {
  return randomBytes(24).toString("base64url");
}

export async function loadOrCreateControlToken(tokenFile) {
  await mkdir(path.dirname(tokenFile), { recursive: true });

  try {
    const saved = (await readFile(tokenFile, "utf8")).trim();
    if (/^[A-Za-z0-9_-]{32}$/.test(saved)) return saved;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const token = createControlToken();
  try {
    await writeFile(tokenFile, token + "\n", {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx"
    });
    return token;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const saved = (await readFile(tokenFile, "utf8")).trim();
    if (/^[A-Za-z0-9_-]{32}$/.test(saved)) return saved;
    await writeFile(tokenFile, token + "\n", { encoding: "utf8", mode: 0o600 });
    return token;
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

function isAuthorized(req, token) {
  const header = String(req.headers.authorization ?? "");
  const supplied = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
  const expected = Buffer.from(token);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) throw new Error("Request body is too large.");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export async function startControlPanel({
  token,
  getSettings,
  updateSettings,
  getInactiveGroups,
  getInactiveMembers,
  warnInactiveMembers,
  removeInactiveMembers,
  port = 8787
}) {
  if (!token || typeof getSettings !== "function" || typeof updateSettings !== "function") {
    throw new Error("Control panel requires a token and settings handlers.");
  }

  const server = createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = requestUrl.pathname;

      if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const html = await readFile(PAGE);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy": "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
        });
        res.end(html);
        return;
      }

      if (!pathname.startsWith("/api/")) {
        sendJson(res, 404, { error: "Not found." });
        return;
      }

      if (!isAuthorized(req, token)) {
        sendJson(res, 401, { error: "Enter the current control-panel access code." });
        return;
      }

      if (req.method === "GET" && pathname === "/api/status") {
        sendJson(res, 200, { settings: getSettings() });
        return;
      }

      if (req.method === "GET" && pathname === "/api/inactivity/groups") {
        if (typeof getInactiveGroups !== "function") {
          sendJson(res, 503, { error: "Inactive-member tracking is not available." });
          return;
        }
        sendJson(res, 200, { groups: await getInactiveGroups() });
        return;
      }

      if (req.method === "GET" && pathname === "/api/inactivity/members") {
        if (typeof getInactiveMembers !== "function") {
          sendJson(res, 503, { error: "Inactive-member tracking is not available." });
          return;
        }
        const groupJid = requestUrl.searchParams.get("group") || "";
        if (!groupJid.endsWith("@g.us")) {
          sendJson(res, 400, { error: "Select a valid group." });
          return;
        }
        sendJson(res, 200, { members: await getInactiveMembers(groupJid) });
        return;
      }

      if (req.method === "POST" && (
        pathname === "/api/inactivity/warn" ||
        pathname === "/api/inactivity/remove"
      )) {
        const handler = pathname.endsWith("/warn") ? warnInactiveMembers : removeInactiveMembers;
        if (typeof handler !== "function") {
          sendJson(res, 503, { error: "Inactive-member management is not available." });
          return;
        }
        const body = await readJsonBody(req);
        const groupJid = typeof body.groupJid === "string" ? body.groupJid : "";
        const participantJids = body.participantJids;
        if (!groupJid.endsWith("@g.us") ||
            !Array.isArray(participantJids) ||
            participantJids.length < 1 ||
            participantJids.length > 10 ||
            participantJids.some(jid => typeof jid !== "string" || !jid.includes("@"))) {
          sendJson(res, 400, { error: "Select a valid group and between 1 and 10 members." });
          return;
        }
        const result = await handler(groupJid, [...new Set(participantJids)]);
        sendJson(res, 200, result);
        return;
      }

      if (req.method === "POST" && pathname === "/api/settings") {
        const patch = await readJsonBody(req);
        const allowed = new Set(["antiLinkEnabled", "welcomeEnabled", "welcomeMessage"]);
        const keys = Object.keys(patch);
        if (!keys.length || keys.some(key => !allowed.has(key))) {
          sendJson(res, 400, { error: "Unsupported setting." });
          return;
        }
        for (const key of ["antiLinkEnabled", "welcomeEnabled"]) {
          if (key in patch && typeof patch[key] !== "boolean") {
            sendJson(res, 400, { error: key + " must be ON or OFF." });
            return;
          }
        }
        for (const key of ["welcomeMessage"]) {
          if (key in patch && (typeof patch[key] !== "string" || !patch[key].trim() || patch[key].length > 500)) {
            sendJson(res, 400, { error: "Welcome message must contain 1–500 characters." });
            return;
          }
        }
        await updateSettings(patch);
        sendJson(res, 200, { settings: getSettings(), message: "Settings saved." });
        return;
      }

      sendJson(res, 404, { error: "Unknown API route." });
    } catch (error) {
      sendJson(res, 400, { error: error?.message || "Request failed." });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", resolve);
  });
  return server;
}
