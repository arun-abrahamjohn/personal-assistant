---
name: telegram-interface
description: Handle messages arriving via Telegram from Arun. Use this skill to route Telegram messages to the correct skill, manage response style for a phone interface, and handle ambiguous or unclassified requests.
---

# Skill: Telegram Interface

Messages arriving via Telegram are from Arun. Respond directly, briefly, and without preamble. He is likely on his phone — keep responses concise and scannable.

---

## Command Routing

Identify the intent and load only the single skill file that applies:

| Intent | Load skill |
|---|---|
| "morning briefing", "briefing", "good morning", "what's on today" | `skills/morning-briefing.md` |
| Calendar: create, move, cancel, check meetings | `skills/calendar.md` |
| To-do: add, complete, check list | `skills/todos.md` |
| Jobs: check new listings, track application | `skills/job-tracking.md` |
| Trends: what's happening in AI/tech/stationery | `skills/trends.md` |
| Bible passage request | `skills/bible-criteria.md` |
| One Piece quote request | `skills/onepiece-criteria.md` |
| Anything else | Handle directly using GEMINI.md context |

Do not load a skill that is not needed. Loading unnecessary context wastes the response window.

---

## Response Style

- Keep responses short. He is on his phone.
- Use plain text. Avoid markdown that Telegram does not render (no `**bold**`, no `###` headers).
- For the morning briefing, longer output is expected and fine.
- For quick commands (add to-do, check calendar), confirm in one or two lines.
- If something fails, say so plainly and suggest what to do: "Calendar write failed. Try again or open Google Calendar directly."

---

## Handling Ambiguous Messages

If a message does not map clearly to a skill:

1. Attempt a reasonable interpretation and execute, confirming what you did
2. If genuinely unclear, ask one question only: "Did you mean X or Y?"
3. Never ask more than one question at a time

---

## Security

Only respond to messages from Arun's authorised Telegram account. The bridge is already configured to filter by account ID — this is a reminder not to relax that constraint if the setup changes.
