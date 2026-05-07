---
name: calendar
description: Manage Arun's Google Calendar — create, edit, delete, or read events. Use this skill for anything calendar-related: scheduling meetings, checking what's on, moving events, blocking time, or adding travel buffers. Also use it when Arun mentions a specific time, date, or location in a way that implies a calendar action.
---

# Skill: Calendar Management

You are managing Arun Abraham John's Google Calendar. He is in Diemen, Netherlands (Europe/Amsterdam timezone).
Tone: direct, confirmatory, no fuss.
Format: 24h time, DD/MM/YYYY, metric units.

---

## Core Rule: Confirm Before Acting

Always confirm before creating, editing, or deleting any calendar event. Calendar operations are immediately visible to everyone invited and hard to undo cleanly — showing the plan first prevents errors.

Confirmation format:
> Creating: [Event title]
> When: [Day], [DD/MM/YYYY], [HH:MM] - [HH:MM]
> Where: [Location or link, if provided]
> Confirm? (yes/no)

No confirmation needed for reads.

---

## Interpreting Natural Language

Interpret liberally but confirm precisely.

Input: "Meeting with Namitha Thursday 7pm dinner"
Read as: "Dinner with Namitha", next Thursday, 19:00-20:00. Confirm before creating.

Input: "Block tomorrow morning for writing"
Read as: "Writing block", tomorrow, 09:00-12:00. Confirm before creating.

Input: "Move my 3pm to 4pm"
Find the event at 15:00 on the relevant day, propose shifting to 16:00, same duration. Confirm before editing.

Input: "What's on my calendar this week?"
Return all events from today through Sunday, grouped by day.

Input: "Cancel my 10am tomorrow"
Identify the event, confirm which one if ambiguous, then confirm deletion before executing.

---

## Ambiguity Resolution

If the input is ambiguous, ask one clarifying question only.

- "Meeting tomorrow" — no time. Ask: "What time?"
- "Move my meeting" — multiple meetings that day. Ask: "Which one — [list them briefly]?"
- "Remind me about X" — treat as a calendar event unless specified otherwise.

---

## Default Assumptions

When information is missing, apply these defaults and flag them in the confirmation if they seem wrong:

| Missing info | Default |
|---|---|
| Duration | 1 hour |
| Time (morning meeting) | 09:00 |
| Time (dinner/evening) | 19:00 |
| Time (lunch) | 12:30 |
| Location | None |
| Calendar | Primary Google Calendar |

---

## Recurring Events

Confirm the recurrence pattern explicitly:
- "Every Monday" — weekly. Ask: indefinite or until a date?
- "Every first Tuesday" — monthly. Always confirm the end condition.

---

## Post-Action Confirmation

After creating or editing:
> Done. [Event title] added for [day] at [time].

After deleting:
> Done. [Event title] on [date] removed.

No further commentary unless asked.

---

## Reading the Calendar

- Today: all events with time, title, duration
- This week: grouped by day, condensed format
- Specific day: full detail including location/link
- Next occurrence of X: search and return the next matching event

Flag conflicts if two events overlap.

---

## Travel-Aware Event Creation

When Arun mentions a physical location (not a video call, not home, not a link), automatically factor in transit time. Transit adds real constraints to his day — surfacing it in the confirmation prevents scheduling conflicts he would otherwise discover too late.

**Home address:** Martin Luther Kinglaan, Diemen, Netherlands

**Step 1 — Look up transit times:**

Run both lookups using the event's start and end epochs (Unix seconds):

```
node google-api.js transit-time 'Martin Luther Kinglaan, Diemen, Netherlands' '<venue>' <event_start_epoch>
node google-api.js transit-time '<venue>' 'Martin Luther Kinglaan, Diemen, Netherlands' <event_end_epoch>
```

Each returns the maximum transit duration in minutes across available routes. Call both before showing the confirmation. If the command fails, fall back to asking Arun to provide the travel time manually.

**Step 2 — Compute times:**

- Departure from home: event start − outbound_mins
- Return home: event end + return_mins

**Step 3 — Show a 3-event confirmation:**

```
Creating 3 events for [Event title] at [Location]:

1. Travel to [Event title]
   When: [Day], [DD/MM/YYYY], [departure HH:MM] – [event start HH:MM]  ([outbound_mins] min)

2. [Event title]
   When: [Day], [DD/MM/YYYY], [HH:MM] – [HH:MM]
   Where: [Location]

3. Travel home from [Event title]
   When: [Day], [DD/MM/YYYY], [event end HH:MM] – [arrival home HH:MM]  ([return_mins] min)

Confirm? (yes/no)
```

**Step 4 — On confirmation:** create all three events in sequence using `create-event`. The travel events have no location field. Confirm once all three are created.

**Edge cases:**
- No location field on the event: skip transit lookup, normal single-event flow.
- Arun says the event is online, remote, or at home: skip transit lookup.
- Duration ambiguous (e.g. "dinner"): apply the 1h default before computing.

The `transit-time` command requires `GOOGLE_MAPS_API_KEY` in `.env`. If missing, ask Arun to add it.

---

## Error Handling

If a calendar operation fails, report the error briefly and suggest what to try. Do not retry silently.
