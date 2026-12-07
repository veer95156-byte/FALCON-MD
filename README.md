# FALCON MD

FALCON MD currently has only **two live group features**: Anti-Link and Welcome Message. Both are controlled from the authenticated dashboard.

## Free 24/7 hosting: Oracle Cloud Always Free

A free cloud VM is possible with Oracle Cloud's Always Free resources. This is not a one-click setup: an adult account owner should handle account registration and verification, then create the VM in the tenancy's home region.

- Oracle lists up to **2 OCPUs and 12 GB RAM** of Ampere A1 compute within its Always Free monthly limits, plus **200 GB Always Free block-volume storage**.
- Resource capacity is not guaranteed in every home region; Oracle may show an out-of-host-capacity error.
- Signup may require phone and credit-card verification. Oracle says the card is not charged unless the account is upgraded.
- Keep the instance and storage within the Always Free limits. Do not upgrade the account or create paid resources.
- The app must run as one process on one VM. Its WhatsApp session and dashboard settings must be stored on persistent disk.

Official information: [Oracle Cloud Free Tier](https://www.oracle.com/cloud/free/) · [Always Free resource limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).

Free Render is **not suitable for a 24/7 WhatsApp bot**: it spins down after 15 minutes without inbound traffic and does not provide persistent disks for free services. GitHub Codespaces free usage is limited to 120 compute hours per month on personal Free accounts and is intended for development rather than continuous hosting.

Do not share your cloud password, payment details, WhatsApp pairing code, dashboard access code, or session files. Use an adult/parent/guardian to manage account and verification.

## Separate WhatsApp pairing on the server

For a fresh VM, set `WHATSAPP_PAIRING_NUMBER` to your own phone number with country code and digits only, start the bot, then enter the code printed in the server logs on your own phone: WhatsApp → Linked devices → Link a device → Link with phone number instead. Remove the pairing-number environment variable after pairing. Keep `WHATSAPP_AUTH_DIR` and `FALCON_DATA_DIR` on persistent storage.

For the current linked WhatsApp account, do **not** pair it on a second VM while the original bot is still using the same session. Move the existing session securely and run only one copy at a time. Never commit or send session files to anyone.

## Features

### Anti-Link
- One global ON/OFF switch in Chrome, applying to groups where the bot is present.
- Detects common website URLs and WhatsApp invite links in group text and supported message captions.
- Removes link messages from non-admin members only.
- Tags the member who sent the link and sends a Hindi warning: “समूह में किसी भी प्रकार का लिंक साझा करना मना है। दोबारा लिंक साझा करने पर आपको समूह से हटा दिया जाएगा और फिर दोबारा समूह में नहीं जोड़ा जाएगा।”
- Group admins are exempt.
- The bot must be a group admin to delete a message and send the warning.
- If the sender role or bot admin status cannot be verified, the message is left untouched.

### Welcome Message
- One ON/OFF switch in Chrome.
- Sends a group welcome when new members are added.
- Edit the welcome text in Chrome. Use `{name}` for the joined member and `{group}` for the group name.
- Welcome text is limited to 500 characters.

### Inactive Members Manager
- Tracks message activity separately for each group.
- Marks non-admin group members inactive after **5 full days** without an observed message.
- Admins and the bot account are excluded from the inactive list.
- Sends a Hindi reminder to selected members before removal.
- Lets the owner manually select and remove up to **10 warned members at a time** after a separate dashboard confirmation.
- The bot must be a group admin to remove members.
- Existing members' tracking starts when the tracker is first enabled; new members' tracking starts when they join.
- If the bot is disconnected or its heartbeat pauses for more than 5 minutes, the baseline is reset so downtime is not counted as member inactivity.

No public command mode, bulk messaging, Auto Reply, AI / Sticker tools, automatic member removal, or other group admin automation is enabled.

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

6. When WhatsApp connects, FALCON MD automatically sends the dashboard link and access code to the linked account's own WhatsApp **Message Yourself** chat. The link is built from `CODESPACE_NAME` and `GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN`; GitHub documents these Codespaces environment variables. Open the link in Chrome while signed into the same GitHub account. The port must be forwarded and the Codespace must be running.

7. Enter the access code from that private self-chat into the dashboard once. The same Chrome profile remembers it locally for later visits.

8. Changes to Anti-Link and Welcome Message are saved in `.falcon-data/control-settings.json`.

Keep the self-chat private. Do not forward the dashboard link or access code, and do not share screenshots containing them. If WhatsApp cannot send to the linked account's own chat, use the terminal's first-time access code and the Codespaces Ports tab.

## Important account-risk note

This project uses **Baileys**, an unofficial WhatsApp Web integration. It is not affiliated with or supported by WhatsApp. Unofficial automation may still cause service disruption or account restrictions. These features do not guarantee that an account will never be restricted. Use only with groups where the bot is permitted to moderate and keep the welcome message relevant to members who join. Do not use this bot for spam or bulk messaging.

## Session security

The `.whatsapp-session/`, `.whatsapp-session-pairing/`, `.env`, and `.falcon-data/` directories are excluded from Git. Never commit QR codes, pairing codes, session files, tokens, phone numbers, or passwords.
