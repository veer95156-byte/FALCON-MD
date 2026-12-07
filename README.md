# FALCON MD

FALCON MD currently has only **two live group features**: Anti-Link and Welcome Message. Both are controlled from the authenticated Chrome dashboard.

## Start a separate FALCON MD for your own WhatsApp number

**[Open FALCON MD in GitHub Codespaces](https://codespaces.new/veer95156-byte/FALCON-MD)**

Use this link when setting up a separate bot instance. Each person must sign in to their own GitHub account and create their own Codespace. The Codespace and WhatsApp session belong to the person who creates them; this does not connect to or reuse the original owner's WhatsApp session.

1. Open the link and sign in to GitHub.
2. Tap **Create codespace**. The setup installs the project dependencies automatically.
3. When the Codespace opens, open **Terminal → New Terminal** and run:

   ```bash
   npm run whatsapp:pair
   ```

4. When asked, enter your own WhatsApp number with country code, digits only (India: start with `91`). The terminal displays a pairing code.
5. On your own phone, open WhatsApp → **Linked devices** → **Link a device** → **Link with phone number instead**, then enter the code shown in your Codespace. Never send this code to anyone.
6. Wait for the terminal to say FALCON MD is connected. In the **Ports** tab, open port **8787** in your browser.
7. On the first dashboard visit, enter the private dashboard access code shown in the terminal. Your own Chrome profile remembers it for later visits.

Keep the Codespace running while you need the bot online. When it stops or sleeps, reopen the same Codespace and run `npm run whatsapp:pair` again; it will reuse that Codespace's saved session. Do not delete `.whatsapp-session-pairing/` or `.falcon-data/`.

GitHub account access and Codespaces usage limits apply. The setup link creates a Codespace; it does not perform WhatsApp's phone confirmation automatically.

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

## Run an existing paired bot in GitHub Codespaces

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

6. The first time only, enter the private dashboard access code printed in the Terminal and press **CONNECT**. This Chrome profile remembers the access locally, so later visits connect automatically.

7. Switch Anti-Link and Welcome ON/OFF and edit the welcome text. Changes are saved in `.falcon-data/control-settings.json` and survive restarts.

Keep the access code private. Do not share it in messages or screenshots.

## Important account-risk note

This project uses **Baileys**, an unofficial WhatsApp Web integration. It is not affiliated with or supported by WhatsApp. Unofficial automation may still cause service disruption or account restrictions. These features do not guarantee that an account will never be restricted. Use only with groups where the bot is permitted to moderate and keep the welcome message relevant to members who join. Do not use this bot for spam or bulk messaging.

## Session security

The `.whatsapp-session/`, `.whatsapp-session-pairing/`, `.env`, and `.falcon-data/` directories are excluded from Git. Never commit QR codes, pairing codes, session files, tokens, or passwords.
