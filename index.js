// FALCON MD command-system demo.
// This entry point does not connect to WhatsApp.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleMessage } from "./src/commands.js";

export { handleMessage };

const isMainFile =
  process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainFile) {
  const input = process.argv.slice(2).join(" ");
  const reply = handleMessage(input);

  console.log(reply ?? "Unknown command. Type menu.");
}