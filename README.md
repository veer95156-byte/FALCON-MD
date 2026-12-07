# FALCON MD

FALCON MD currently has only **two live group features**: Anti-Link and Welcome Message. Both are controlled from the authenticated dashboard.

## Deploy FALCON MD to an always-on server (Render)

**[Deploy FALCON MD to Render](https://render.com/deploy?repo=https://github.com/veer95156-byte/FALCON-MD)**

This Blueprint creates one Render web service in Singapore with a paid always-on compute plan and a 1 GB persistent disk. The persistent disk stores the WhatsApp login session, dashboard access code, and settings across service restarts and deployments.

1. Open the Deploy link and sign in to your own Render account. Connect GitHub when asked and select this repository.
2. Review the service and pricing before approving. The Blueprint uses the `0.5c-512mb` plan and a 1 GB disk. Render currently lists this compute plan at US$7/month and disk storage at US$0.25/GB/month; taxes and any additional usage may apply.
3. During setup, enter your own WhatsApp number in `WHATSAPP_PAIRING_NUMBER` using digits only with country code (India: 91 followed by your number). Do not put a plus sign, spaces, or dashes.
4. Deploy. Open the service's **Logs** page. The first startup prints a WhatsApp pairing code and the first-time dashboard access code. Keep the logs private; do not share either code or screenshots of them.
5. On your own phone, open WhatsApp → **Linked devices** → **Link a device** → **Link with phone number instead**, then enter the pairing code from the private Render logs.
6. After the terminal/logs report that FALCON MD is connected, remove the `WHATSAPP_PAIRING_NUMBER` environment variable from Render and apply the change. The linked WhatsApp session stays in the persistent disk.
7. Open the service's `onrender.com` URL in Chrome. Enter the dashboard access code from the first-start logs once. Your own Chrome profile remembers it.
8. Switch Anti-Link and Welcome ON/OFF and edit the welcome message from the dashboard.

Use **one Render service per WhatsApp account**. To set up a separate bot for a friend, the friend must deploy their own separate service, use their own WhatsApp number, and keep their own dashboard code and session private. Never copy a session folder or share a pairing code/access code.

Render paid services do not spin down like free services, but no hosting provider can guarantee uninterrupted 100% uptime. Render may restart a service for maintenance or deployments; the persistent disk preserves the stored session across these restarts. Keep the service on one instance because a WhatsApp session must not be opened by two bot processes at the same time.

## Start a separate FALCON MD in GitHub Codespaces (alternative)

**[Open FALCON MD in GitHub Codespaces](https://codespaces.new/veer95156-byte/FALCON-MD)**

Each person must create their own Codespace and use their own WhatsApp account. Codespaces can stop or sleep, so this option is not intended for continuous 24/7 operation.

1. Open the link and sign in to GitHub.
2. Tap **Create codespace**. The setup installs project dependencies automatically.
3. Open **Terminal → New Terminal** and run:

   ```bash
   npm run whatsapp:pair
   ```

4. Enter your own WhatsApp number with country code, digits only. The terminal displays a pairing code.
5. On your phone, open WhatsApp → **Linked devices** → **Link a device** → **Link with phone number instead**, then enter the code.
6. Open port **8787** in the Codespaces **Ports** tab and enter the private dashboard access code shown in the terminal.

Do not delete `.whatsapp-session-pairing/` or `.falcon-data/`.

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

7. Changes to Anti-Link and Welcome Message are saved in `.falcon-data/control-settings.json`.

Keep the dashboard access code private. Do not share it in messages or screenshots.

## Important account-risk note

This project uses **Baileys**, an unofficial WhatsApp Web integration. It is not affiliated with or supported by WhatsApp. Unofficial automation may still cause service disruption or account restrictions. These features do not guarantee that an account will never be restricted. Use only with groups where the bot is permitted to moderate and keep the welcome message relevant to members who join. Do not use this bot for spam or bulk messaging.

## Session security

The `.whatsapp-session/`, `.whatsapp-session-pairing/`, `.env`, and `.falcon-data/` directories are excluded from Git. Never commit QR codes, pairing codes, session files, tokens, phone numbers, or passwords.
