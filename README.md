# FALCON-MD

A prefix-free command-system prototype and browser console for a FALCON MD style bot.

## Current status

This project includes a local command demo, a browser dashboard, browser-local owner/bot settings, feature preview switches, and a custom Auto Reply rule tester. **It is not connected to WhatsApp**, does not read or send WhatsApp messages, and does not perform group moderation.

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

4. Use **Owner & Bot Settings** to change the display name, owner name, welcome template, and six local feature preview switches. Click **Save Settings** to store these values in the current browser's local storage.

5. In **Custom Auto Reply Rules**, enter a trigger phrase and reply text, then click **Add Rule**. Rules save in this browser. Add up to 20. Matching is case-insensitive and checks whether a sample message contains the trigger phrase. Use **Test a Sample Message** to preview the first matching reply.

6. Test `menu`, `ping`, `botname`, `owner`, `about`, `welcome`, `features`, `autoreply`, and `replytest` without a prefix.

Stop the server with `Ctrl+C` in the terminal.

## Local settings

- Bot display name: updates the dashboard heading and `botname` / `about` responses.
- Owner name: used by the `owner` command.
- Welcome template: supports `{name}` and `{group}` placeholders in the dashboard preview and `welcome` command response.
- Feature switches: locally preview Group Welcome, Anti-Link, Admin Commands, Sticker Tools, AI Chat, and Auto Reply as ON/OFF.
- Auto Reply rules: each rule consists of a trigger word/phrase and reply text. Up to 20 rules are stored locally. Duplicate triggers update the existing rule.

These values stay in the current browser's local storage. They are not uploaded to GitHub and are not sent to WhatsApp. Clearing browser site data may remove them. Switching a feature ON only changes its local preview state; it does not make a live bot action happen.

## Test the command handlers

```bash
npm test
npm start -- menu
npm start -- ping
npm start -- autoreply
npm start -- replytest hello
```

## Demo commands

| Command | Demo response |
|---|---|
| `menu` | Displays the FALCON MD command menu |
| `help` | Shows command usage |
| `ping` | Returns a Pong response |
| `botname` | Shows the locally configured bot name |
| `owner` | Shows the locally configured owner name |
| `about` | Shows the configured bot display name and demo status |
| `welcome` | Previews the saved welcome message template and local ON/OFF state |
| `features` | Lists all six local feature preview switches |
| `autoreply` | Lists saved browser-local Auto Reply rules and status |
| `replytest <sample message>` | Tests a sample message against the local rules |
| `antilink`, `admin`, `sticker`, `aichat` | Shows each local preview switch state |

Commands are prefix-free: enter `menu`, not `.menu`.

## WhatsApp integration

No WhatsApp connection is configured. The feature switches, Auto Reply rules, and commands above are dashboard previews, not active WhatsApp features. Unofficial WhatsApp Web automation can lead to account restrictions and may stop working when WhatsApp changes its service. Use supported, authorized integrations and follow the relevant platform terms.

## Credentials and privacy

Never commit QR images, pairing codes, WhatsApp session/auth folders, access tokens, API keys, or passwords. Keep secrets in private environment variables or a secure secret store. This repository is public.
