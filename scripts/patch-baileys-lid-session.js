import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  patchBaileysLidMappingSource,
  patchBaileysMessagesSendSource
} from "../src/baileys-patch.js";

const root = process.cwd();
const packageRoot = path.join(root, "node_modules", "@whiskeysockets", "baileys");
const packagePath = path.join(packageRoot, "package.json");
const lidMappingPath = path.join(packageRoot, "lib", "Signal", "lid-mapping.js");
const messagesSendPath = path.join(packageRoot, "lib", "Socket", "messages-send.js");

const packageInfo = JSON.parse(await readFile(packagePath, "utf8"));
if (packageInfo.version !== "7.1.1") {
  throw new Error(
    "FALCON's Baileys LID hotfix is pinned to 7.1.1; found " +
    String(packageInfo.version) + ". Refusing to modify an unexpected version."
  );
}

const [lidMappingSource, messagesSendSource] = await Promise.all([
  readFile(lidMappingPath, "utf8"),
  readFile(messagesSendPath, "utf8")
]);

const lidResult = patchBaileysLidMappingSource(lidMappingSource);
const sendResult = patchBaileysMessagesSendSource(messagesSendSource);

if (lidResult.changed) await writeFile(lidMappingPath, lidResult.source, "utf8");
if (sendResult.changed) await writeFile(messagesSendPath, sendResult.source, "utf8");

if (lidResult.changed || sendResult.changed) {
  console.log("[FALCON] Applied the guarded Baileys LID/session hotfix for v7.1.1.");
} else {
  console.log("[FALCON] Baileys LID/session hotfix is already present.");
}
