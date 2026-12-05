# Whisper — temporary browser chat

A responsive Node.js chat application with no dependencies. Anonymous room links, real-time messages via Server-Sent Events, optional display names (click the room title on mobile), emoji, GIF upload, image/video/audio previews, general file attachments (8 MB each), microphone recordings (up to 60 seconds), and clear chat for everyone.

## Run locally
Install Node.js 20+ and run `npm start` inside this folder. Open http://localhost:3000 and copy the generated room link. Paste it in another browser tab or browser window to test. localhost is not accessible to someone on another device over the internet.

## Deploy to a public HTTPS URL
1. Upload the contents of this folder to a GitHub repository (package.json and server.js must be at its root).
2. Open https://dashboard.render.com/ and create a Web Service connected to the repository. Choose Node runtime, build command `npm install`, start command `npm start` and the Free instance type if available.
3. After deployment, open the assigned HTTPS service URL. Click Invite to copy the complete room URL, including the #room-token, and send that link to your friend. Neither chat participant needs an account. The hosting owner needs a hosting account. Free hosting may sleep or restart.

## Privacy and limits
This is a prototype, not an audited secure messenger. The link is the access secret; anyone who knows it can read, send, or clear the room. HTTPS protects transport, but messages are not end-to-end encrypted and the server operator can read them. History is held in RAM, not a database, and is capped at 120 messages or 32 MB of encoded data per room. History disappears on server restart, or approximately one hour after the last room connection closes (unless someone reopens the room first). Clear chat removes the current server history and resets connected clients; it cannot erase downloaded copies, screenshots, or copies saved by recipients. Media previews only support selected safe media formats; other files are offered as downloads. GIF sharing is via uploading a GIF file; no external GIF search service. No authentication, abuse protection beyond basic capacity limits, malware scanning, or production-grade moderation. Do not use for sensitive conversations.
