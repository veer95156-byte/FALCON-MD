// FALCON MD command-system demo.
// This entry point does not connect to WhatsApp.
import { handleMessage } from "./src/commands.js";

export { handleMessage };

const isMainFile = process.argv[1]
  && import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (isMainFile) {
  const input = process.argv.slice(2).join(" ");
  const reply = handleMessage(input);

  console.log(reply ?? "Unknown command. Type menu.");
}