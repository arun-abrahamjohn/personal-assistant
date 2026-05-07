# Setup Reference — Personal Assistant Infrastructure

This file is for Arun's reference only. It is not loaded by the assistant during normal operation.

---

## Keeping the Assistant Running

### The problem: Mac asleep or off

The Telegram bridge runs as a Node.js process. If the Mac is asleep, the cron job will not fire and the bridge will not respond. If the Mac is off, the bridge process stops entirely.

**Simplest fix:** Leave the Mac plugged in on sleep overnight. Enable "Prevent sleeping when connected to power" in System Settings > Battery > Options. The morning briefing cron (07:00 daily) will then fire reliably.

**If the Mac restarts:** The bridge process does not restart automatically unless a launch agent is configured (see below). Restart it manually:
```bash
node /Users/personalassistant/personal-assistant/telegram_bridge.js >> /tmp/telegram_bridge.log 2>&1 &
```

**Fallback when the Mac is off and something is urgent:** The Gemini app on your phone has Google Calendar and Google Tasks connected and can handle it directly.

---

## Auto-Restart on Login (LaunchAgent)

To have the Telegram bridge restart automatically when the Mac starts, create a launch agent:

File: `~/Library/LaunchAgents/com.arun.pa-telegram.plist`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.arun.pa-telegram</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/node</string>
        <string>/Users/personalassistant/personal-assistant/telegram_bridge.js</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>
    <key>StandardOutPath</key>
    <string>/tmp/pa-telegram.log</string>
    <key>StandardErrorPath</key>
    <string>/tmp/pa-telegram-error.log</string>
</dict>
</plist>
```

Load it:
```bash
launchctl load ~/Library/LaunchAgents/com.arun.pa-telegram.plist
```

`KeepAlive: true` means macOS will restart the bridge automatically if it crashes.

---

## Cron Jobs

```
0 7 * * * /usr/local/bin/node /Users/personalassistant/personal-assistant/morning-briefing.js >> /tmp/morning-briefing.log 2>&1
```

Edit with `crontab -e`. Check logs at `/tmp/morning-briefing.log`.

---

## Environment Variables (.env)

Located at `/Users/personalassistant/personal-assistant/.env`. Required keys:

| Key | Purpose |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Telegram bot API token |
| `TELEGRAM_USER_ID` | Your Telegram account ID (allowlist) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | Google OAuth refresh token |
| `GOOGLE_MAPS_API_KEY` | Used for transit-time lookups in calendar skill |
