import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { patchBaileysLidSessionRefresh } from "../src/baileys-patch.js";

const root = process.cwd();
const packagePath = path.join(root, "node_modules", "@whiskeysockets", "baileys", "package.json");
const sourcePath = path.join(root, "node_modules", "@whiskeysockets", "baileys", "lib", "Socket", "messages-send.js");

const packageInfo = JSON.parse(await readFile(packagePath, "utf8"));
if (packageInfo.version !== "7.1.1") {
  throw new Error(
    "FALCON's Baileys session patch is pinned to 7.1.1; found " +
    String(packageInfo.version) + ". Refusing to modify an unexpected version."
  );
}

const source = await readFile(sourcePath, "utf8");
const result = patchBaileysLidSessionRefresh(source);

if (result.changed) {
  await writeFile(sourcePath, result.source, "utf8");
  console.log("[FALCON] Applied Baileys LID session-refresh hotfix for v7.1.1.");
} else {
  console.log("[FALCON] Baileys LID session-refresh hotfix is already present.");
}
