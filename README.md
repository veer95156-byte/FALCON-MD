# FALCON MD

FALCON MD currently has only **two live group features**: Anti-Link and Welcome Message. Both are controlled from the authenticated Chrome dashboard.

## Features

### Anti-Link
- One global ON/OFF switch in Chrome, applying to groups where the bot is present.
- Detects common website URLs and WhatsApp invite links in group text and supported message captions.
- Removes link messages from non-admin members only.
- Group admins are exempt.
- The bot must be a group admin to delete a message.
- If the sender role or bot admin status cannot be verified, the message is left untouched.

### Welcome Message
- One ON/OFF switch in Chrome.
- Sends a group welcome when new members are added.
- Edit the welcome text in Chrome. Use `{name}` for the joined member and `{group}` for the group name.
- Welcome text is limited to 500 characters.

No public command mode, bulk messaging, Auto Reply, AI / Sticker tools, or other group admin automation is enabled.

## Run in GitHub Codespaces

Requires Node.js 20 or newer.

1. Pull the latest changes:

   ```bash
   git pull --ff-only origin main
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Run tests:

   ```bash
   npm test
   ```

4. Start FALCON MD with your existing paired session:

   ```bash
   npm run whatsapp:pair
   ```

   This reuses `.whatsapp-session-pairing/` when it is already linked. Do not delete that folder. If the terminal asks for a phone number again, stop and check before proceeding.

5. Open the Codespaces **Ports** tab. Forward port `8787` if needed, then click **Open in Browser**.

6. The Chrome page asks for the private dashboard access code printed in the Terminal. Select only the code with your mouse and use the terminal's right-click **Copy** option; do not press `Ctrl+C` in the running terminal because that stops the bot. Paste the code into the browser and press **CONNECT**.

7. Switch Anti-Link and Welcome ON/OFF and edit the welcome text. Changes are saved in `.falcon-data/control-settings.json` and survive restarts.

Keep the access code private. Do not share it in messages or screenshots.

## Important account-risk note

This project uses **Baileys**, an unofficial WhatsApp Web integration. It is not affiliated with or supported by WhatsApp. Unofficial automation may still cause service disruption or account restrictions. These features do not guarantee that an account will never be restricted. Use only with groups where the bot is permitted to moderate and keep the welcome message relevant to members who join. Do not use this bot for spam or bulk messaging.

## Session security

The `.whatsapp-session/`, `.whatsapp-session-pairing/`, `.env`, and `.falcon-data/` directories are excluded from Git. Never commit QR codes, pairing codes, session files, tokens, or passwords.
