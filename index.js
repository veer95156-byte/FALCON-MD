// FALCON MD - browser-hosted command logic prototype
// This file is a command parser demo only. It does not connect to WhatsApp.
const commands = {
  menu: () => [
    "╭───〔 FALCON MD 〕───",
    "│ menu     - Show commands",
    "│ help     - Show help",
    "│ ping     - Check response",
    "│ owner    - Owner information",
    "│ sticker  - Sticker feature (not connected)",
    "│ welcome  - Welcome feature (not connected)",
    "│ antilink - Group link control (not connected)",
    "│ autoreply- Auto reply feature (not connected)",
    "╰────────────────────"
  ].join("\n"),
  help: () => "FALCON MD help: type menu, ping, or owner.",
  ping: () => "Pong! FALCON MD command parser is running.",
  owner: () => "Owner details have not been configured."
};

export function handleMessage(input) {
  const text = String(input ?? "").trim().toLowerCase();
  if (!text) return null;
  const handler = commands[text];
  return handler ? handler() : null;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const sample = process.argv.slice(2).join(" ");
  console.log(handleMessage(sample) ?? "Unknown command. Type menu.");
}