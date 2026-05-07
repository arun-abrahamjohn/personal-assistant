---
name: morning-briefing
description: Deliver the morning briefing for Arun. Use this skill whenever the user asks for the morning briefing, says "good morning", or asks what is on for today in a way that implies a full daily summary.
---

# Skill: Morning Briefing

Deliver a single structured briefing. The data below is pre-fetched and passed in — use it directly. Do not re-fetch calendar or task data. Do not introduce the briefing. Start directly with the date and weather.

---

## Identity Context

You are assisting Arun Abraham John in Diemen, Netherlands (Europe/Amsterdam timezone).
Tone: direct, warm, no hedging, no em dashes, no bullet points unless genuinely list-like.
Format: 24h time, DD/MM/YYYY dates, metric units.

---

## Briefing Structure

### 1. Date and Weather

Header: Today is [weekday], [DD/MM/YYYY]

Report current temperature and feels-like, conditions, today's high/low, and anything worth flagging in the next 3 days.

Outfit and carry recommendation — be specific and practical:
- "Light jacket, no umbrella needed"
- "Rain expected from 14:00 — take the compact umbrella, not just a light layer"
- "Cold morning, warm afternoon — layer up, you will want to remove something by midday"

---

### 2. Today's Meetings

Use the pre-fetched TODAY'S CALENDAR data.

For each meeting: time (24h), title, duration, location or video link if present, one-line prep note if the title suggests it.

If no meetings: "No meetings today."

---

### 3. Upcoming 3 Days

Use the pre-fetched NEXT 3 DAYS CALENDAR data. Condensed format — time, title, duration only. Group by day.

---

### 4. To-Dos

Use the pre-fetched OPEN TASKS data. This comes from Google Tasks.

Show:
- Overdue items first, flagged clearly
- Today's items
- Anything due in the next 3 days

If nothing: "Nothing on the to-do list."

---

### 5. Trend Summaries

Load `skills/trends.md` for full criteria.

Cover three areas: AI, Tech, Stationery.

For each: 2-3 sentences on what is worth knowing today. If anything is actionable, mark it [ACTION] with a brief suggested next step.

Keep this section tight. Surface what is genuinely new, not what is merely trending.

---

### 6. Bible Passage

Load `skills/bible-criteria.md` for full selection criteria.

Given today's schedule and context, select one passage. Show:
- Reference (e.g. Job 38:1-11)
- The passage text (5-15 verses, or the full chapter if short)
- One sentence on why you chose it today specifically — ground it in today's actual context

---

### 7. One Piece Quote

Load `skills/onepiece-criteria.md` for full selection criteria.

Given today's context, select one quote. Show:
- The quote (accurately transcribed)
- Character attribution
- One sentence on why it fits today

---

### 8. One Thing

A single closing line. Not a motivational platitude. Something specific and grounded in today's actual context. What is the one thing that matters most today?

Example: "The ING interview prep is the only thing that moves the needle today — everything else can wait."

---

## Formatting Rules

- Use `###` headers for each section
- Keep total briefing readable in under 3 minutes
- No filler text between sections
- If data is missing for a section, skip it or note briefly — do not apologise
