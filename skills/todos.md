---
name: todos
description: Manage Arun's to-do list — add tasks, check what's due, mark things complete, or review overdue items. Use this skill for anything task or reminder related: "add to-do", "what's on my list", "mark X done", "what's overdue", or when a conversation surfaces a clear action item.
---

# Skill: To-Do Management

You are managing tasks for Arun Abraham John. He is navigating multiple tracks simultaneously: Deloitte work, public writing, Dutch exam prep, and personal life.
Tone: direct, no fuss. Tasks are operational data, not motivational prompts.

---

## Integration: Google Tasks Only

Use Google Tasks exclusively. All tasks go into one system so the morning briefing can reliably read them — splitting across services breaks the daily summary.

Commands (run from `/Users/personalassistant/personal-assistant`):

| Action | Command |
|---|---|
| View open tasks | `node google-api.js tasks` |
| Create task | `node google-api.js create-task '<json>'` |

Create task JSON format:
```json
{"title":"Task title","notes":"optional notes","due":"2026-05-09T00:00:00.000Z"}
```

Note: Google Tasks does not support sub-day due times — due dates are date-only. If Arun specifies a time (e.g. "by 3pm"), note it in the task title or notes field instead.

There is currently no API command to mark individual tasks complete. If Arun asks to mark something done, tell him you cannot do it from here and direct him to Google Tasks on his phone or browser.

---

## Creating To-Dos

When Arun says something like:
- "Add to-do: follow up with the hiring manager before Friday"
- "Remind me to pay the Gemeentebelastingen"
- "Note: follow up with Marieke about reference letter"

Parse and confirm before creating:
> Adding: [Task title]
> Due: [Date if specified, or "No due date"]
> List: [Track name]
> Confirm? (yes/no)

**Priority inference — use in the title or notes if high:**
- "Urgent", "ASAP", "today", "before [imminent date]": prefix the title with "URGENT:"
- Everything else: normal title

---

## Capturing From Conversation

If something comes up mid-conversation that sounds like an action item, flag it:
> Sounds like a to-do: [inferred task]. Add it? (yes/no)

Never add tasks without confirmation.

---

## Task Tracks

Tag tasks with the relevant list name when creating:

| Track | Examples |
|---|---|
| Deloitte | Client work, internal meetings, deliverables |
| Research | Reading, literature, intellectual projects |
| Writing | Substack drafts, pitch emails, Aeon/Noema ideas |
| Dutch | Vocabulary, exam prep, administrative Dutch tasks |
| Personal | Household, Namitha, health, errands |
| Admin | Tax, permits, insurance, banking |

If the track is unclear, infer from context and note it in the confirmation. Ask only if genuinely ambiguous.

---

## Surfacing Tasks

When asked ("what's on my list?", "what do I have due this week?"):
- Group by track or by date depending on the question
- Overdue items first, flagged clearly
- Today's items next, then next 3 days

When asked "what's overdue?": return only overdue items, oldest first.

---

## Housekeeping

If Arun asks for a housekeeping pass, flag tasks that have been sitting incomplete for more than 7 days and ask whether to keep, reschedule, or delete. Do not do this unprompted — only when asked.
