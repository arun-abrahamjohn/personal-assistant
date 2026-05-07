# Personal assistant

A Node.js-based personal assistant toolkit that integrates Google Calendar, Google Tasks, and Telegram automation for daily operations.

<img width="1672" height="941" alt="140a5100-eb09-4a0e-a2f2-298e835bb7a1" src="https://github.com/user-attachments/assets/2081feda-0a58-4ada-a910-8ec0f9b98119" />

## What this project does

- Reads and manages Google Calendar events via scriptable commands.
- Reads and manages Google Tasks from the terminal.
- Runs a Telegram bridge that relays user messages to Gemini and returns responses.
- Generates and delivers an automated morning briefing to Telegram, including weather, calendar, and task context.

## Main scripts

- `google-api.js`: calendar, tasks, and related Google API operations.
- `telegram_bridge.js`: Telegram bot polling and conversational bridge.
- `morning-briefing.js`: scheduled daily briefing orchestration.
- `find-event.js` and `list-calendars.js`: utility scripts for calendar discovery and lookup.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root with required credentials such as:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_USER_ID`
   - Google API credential references used by the scripts

3. Ensure your Google credentials and OAuth flow are configured for Calendar and Tasks access.

## Notes

- Sensitive files are intentionally excluded from Git via `.gitignore`.
- Logs and local machine artifacts are excluded.
