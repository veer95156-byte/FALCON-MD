# FALCON-MD

A prefix-free command-system prototype and browser console for a FALCON MD style bot.

## Current status

This project includes a local command demo, a browser dashboard, and browser-local settings. **It is not connected to WhatsApp**, does not read or send WhatsApp messages, and does not perform group moderation.

## Browser demo in GitHub Codespaces

Requires Node.js 20 or newer.

1. Pull the latest files in the Codespaces terminal:

   ```bash
   git pull --ff-only origin main
   ```

2. Start the static browser server:

   ```bash
   python3 -m http.server 8000
   ```

3. Open the **Ports** tab in Codespaces. If port `8000` appears, click **Open in Browser**. If it does not appear, use **Forward a Port**, enter `8000`, then open the forwarded port.

4. In the browser dashboard, use **Owner & Bot Settings** to change the display name, owner name, and welcome template. Click **Save Settings** to store these values in the current browser's local storage.

5. Test `menu`, `ping`, `botname`, `owner`, `about`, and `welcome` without a prefix.

Stop the server with `Ctrl+C` in the terminal.

## Local settings

- Bot display name: updates the dashboard heading and `about` response.
- Owner name: used by the `owner` command.
- Welcome template: supports `{name}` and `{group}` placeholders in the dashboard preview and `welcome` command response.

These values stay in the current browser's local storage. They are not uploaded to GitHub and are not sent to WhatsApp. Clearing browser site data may remove them.

## Test the command handlers

```bash
npm test
npm start -- menu
npm start -- ping
```

## Demo commands

| Command | Demo response |
|---|---|
| `menu` | Displays the FALCON MD command menu |
| `help` | Shows command usage |
| `ping` | Returns a Pong response |
| `owner` | Shows the locally configured owner name |
| `about` | Shows the configured bot display name |
| `botname` | Shows the locally configured bot name |
| `welcome` | Previews the saved welcome message template |
| `antilink`, `sticker`, `admin`, `aichat`, `autoreply` | Clearly marked as not connected yet |

Commands are prefix-free: enter `menu`, not `.menu`.

## WhatsApp integration

No WhatsApp connection is configured. The feature commands above are placeholders, not active WhatsApp features. Unofficial WhatsApp Web automation can lead to account restrictions and may stop working when WhatsApp changes its service. Use supported, authorized integrations and follow the relevant platform terms.

## Credentials and privacy

Never commit QR images, pairing codes, WhatsApp session/auth folders, access tokens, API keys, or passwords. Keep secrets in private environment variables or a secure secret store. This repository is public.
