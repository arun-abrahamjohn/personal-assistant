#!/usr/bin/env node
// Usage: node google-api.js <command> [args]
// Commands: calendar-today, calendar-week, tasks, create-event <json>, create-task <json>, clear-tasks
//           transit-time '<origin>' '<destination>' [departure_epoch]
const { google } = require('googleapis');
const https = require('https');
const path = require('path');
const fs = require('fs');

const ENV_FILE = path.join(__dirname, '.env');
const env = {};
fs.readFileSync(ENV_FILE, 'utf-8').split('\n').forEach(line => {
    const m = line.match(/^\s*([\w]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m) env[m[1]] = m[2];
});

function getAuth() {
    const oauth2 = new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
    oauth2.setCredentials({ refresh_token: env.GOOGLE_REFRESH_TOKEN });
    return oauth2;
}

function pad(n) { return String(n).padStart(2, '0'); }
function formatTime(dt) {
    const d = new Date(dt);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function formatDate(dt) {
    const d = new Date(dt);
    return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`;
}
function dayName(dt) {
    return new Date(dt).toLocaleDateString('en-NL', { weekday: 'long', timeZone: 'Europe/Amsterdam' });
}
function durationMins(start, end) {
    return Math.round((new Date(end) - new Date(start)) / 60000);
}

async function calendarRange(daysAhead) {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    const now = new Date();
    const timeMin = new Date(now);
    timeMin.setHours(0, 0, 0, 0);
    const timeMax = new Date(timeMin);
    timeMax.setDate(timeMax.getDate() + daysAhead + 1);

    const res = await cal.events.list({
        calendarId: 'primary',
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        timeZone: 'Europe/Amsterdam'
    });

    return res.data.items || [];
}

async function getTasks() {
    const auth = getAuth();
    const tasks = google.tasks({ version: 'v1', auth });
    const listsRes = await tasks.tasklists.list({ maxResults: 10 });
    const lists = listsRes.data.items || [];

    const now = new Date();
    const todayStr = now.toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });
    const in3DaysStr = new Date(now.getTime() + 3 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });

    let output = [];
    for (const list of lists) {
        const res = await tasks.tasks.list({
            tasklist: list.id,
            showCompleted: false,
            showHidden: false,
            maxResults: 50
        });
        const items = (res.data.items || []).filter(t => t.status !== 'completed');
        if (items.length === 0) continue;
        output.push(`[${list.title}]`);
        const overdue = [], today = [], upcoming = [], rest = [];
        for (const t of items) {
            if (!t.due) { rest.push(t); continue; }
            const dueDateStr = new Date(t.due).toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });
            if (dueDateStr < todayStr) overdue.push(t);
            else if (dueDateStr === todayStr) today.push(t);
            else if (dueDateStr <= in3DaysStr) upcoming.push(t);
            else rest.push(t);
        }
        if (overdue.length) output.push('OVERDUE: ' + overdue.map(t => `${t.title} (due ${formatDate(t.due)})`).join(', '));
        if (today.length) output.push('Today: ' + today.map(t => t.title).join(', '));
        if (upcoming.length) output.push('Next 3 days: ' + upcoming.map(t => `${t.title} (due ${formatDate(t.due)})`).join(', '));
        if (rest.length) output.push('Other: ' + rest.map(t => t.title + (t.due ? ` (due ${formatDate(t.due)})` : '')).join(', '));
    }
    return output.length ? output.join('\n') : 'No open tasks.';
}

async function clearTasks() {
    const auth = getAuth();
    const tasks = google.tasks({ version: 'v1', auth });
    const listsRes = await tasks.tasklists.list({ maxResults: 10 });
    const lists = listsRes.data.items || [];
    let count = 0;
    for (const list of lists) {
        const res = await tasks.tasks.list({
            tasklist: list.id,
            showCompleted: true,
            showHidden: true,
            maxResults: 100
        });
        const items = res.data.items || [];
        for (const t of items) {
            await tasks.tasks.delete({ tasklist: list.id, task: t.id });
            count++;
        }
    }
    return `Cleared ${count} tasks across all lists.`;
}

async function formatEvents(events, groupByDay) {
    if (events.length === 0) return 'No events.';
    if (!groupByDay) {
        return events.map(e => {
            const start = e.start.dateTime || e.start.date;
            const end = e.end.dateTime || e.end.date;
            const time = e.start.dateTime ? `${formatTime(start)}-${formatTime(end)}` : 'All day';
            const dur = e.start.dateTime ? ` (${durationMins(start, end)}min)` : '';
            const loc = e.location ? ` @ ${e.location}` : '';
            const link = e.hangoutLink ? ` | ${e.hangoutLink}` : '';
            return `${time}${dur} ${e.summary || '(no title)'}${loc}${link}`;
        }).join('\n');
    }
    const byDay = {};
    for (const e of events) {
        const start = e.start.dateTime || e.start.date;
        const d = new Date(start);
        d.setHours(0,0,0,0);
        const key = d.toISOString();
        if (!byDay[key]) byDay[key] = { label: `${dayName(start)}, ${formatDate(start)}`, events: [] };
        byDay[key].events.push(e);
    }
    return Object.values(byDay).map(day => {
        const lines = day.events.map(e => {
            const start = e.start.dateTime || e.start.date;
            const end = e.end.dateTime || e.end.date;
            const time = e.start.dateTime ? `${formatTime(start)}-${formatTime(end)}` : 'All day';
            return `  ${time} ${e.summary || '(no title)'}`;
        });
        return `${day.label}\n${lines.join('\n')}`;
    }).join('\n\n');
}

async function createEvent(jsonStr) {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    const data = JSON.parse(jsonStr);
    const res = await cal.events.insert({ calendarId: 'primary', requestBody: data });
    return `Created: ${res.data.summary} on ${formatDate(res.data.start.dateTime || res.data.start.date)} at ${res.data.start.dateTime ? formatTime(res.data.start.dateTime) : 'all day'}`;
}

async function deleteEvent(eventId) {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    await cal.events.delete({ calendarId: 'primary', eventId: eventId });
    return `Deleted event: ${eventId}`;
}

async function getTransitTime(origin, destination, departureEpoch) {
    const apiKey = env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) throw new Error('GOOGLE_MAPS_API_KEY not set in .env');

    const departureTime = departureEpoch
        ? new Date(departureEpoch * 1000).toISOString()
        : new Date().toISOString();

    const body = JSON.stringify({
        origin: { address: origin },
        destination: { address: destination },
        travelMode: 'TRANSIT',
        departureTime,
        computeAlternativeRoutes: true
    });

    const options = {
        hostname: 'routes.googleapis.com',
        path: '/directions/v2:computeRoutes',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'routes.duration',
            'Content-Length': Buffer.byteLength(body)
        }
    };

    return new Promise((resolve, reject) => {
        const req = https.request(options, res => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    if (!result.routes || result.routes.length === 0) throw new Error('No routes found');
                    // duration comes back as "NNNs" string
                    const durations = result.routes.map(r => parseInt(r.duration));
                    resolve(Math.ceil(Math.max(...durations) / 60));
                } catch (e) { reject(e); }
            });
        });
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

async function createTask(jsonStr) {
    const auth = getAuth();
    const tasks = google.tasks({ version: 'v1', auth });
    const data = JSON.parse(jsonStr);
    const listId = data.listId || '@default';
    delete data.listId;
    const res = await tasks.tasks.insert({ tasklist: listId, requestBody: data });
    return `Task added: ${res.data.title}`;
}

async function patchEvent(eventId, jsonStr) {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    const data = JSON.parse(jsonStr);
    const res = await cal.events.patch({ calendarId: 'primary', eventId: eventId, requestBody: data });
    return `Updated: ${res.data.summary} on ${formatDate(res.data.start.dateTime || res.data.start.date)}`;
}

(async () => {
    const cmd = process.argv[2];
    try {
        if (cmd === 'calendar-today') {
            const events = await calendarRange(0);
            const today = new Date(); today.setHours(0,0,0,0);
            const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate()+1);
            const todayEvents = events.filter(e => {
                const s = new Date(e.start.dateTime || e.start.date);
                return s >= today && s < tomorrow;
            });
            console.log(await formatEvents(todayEvents, false));
        } else if (cmd === 'calendar-week') {
            const events = await calendarRange(6);
            console.log(await formatEvents(events, true));
        } else if (cmd === 'calendar-3days') {
            const events = await calendarRange(3);
            // exclude today
            const tomorrow = new Date(); tomorrow.setHours(0,0,0,0); tomorrow.setDate(tomorrow.getDate()+1);
            const future = events.filter(e => new Date(e.start.dateTime || e.start.date) >= tomorrow);
            console.log(await formatEvents(future, true));
        } else if (cmd === 'tasks') {
            console.log(await getTasks());
        } else if (cmd === 'clear-tasks') {
            console.log(await clearTasks());
        } else if (cmd === 'create-event') {
            console.log(await createEvent(process.argv[3]));
        } else if (cmd === 'patch-event') {
            console.log(await patchEvent(process.argv[3], process.argv[4]));
        } else if (cmd === 'delete-event') {
            console.log(await deleteEvent(process.argv[3]));
        } else if (cmd === 'create-task') {
            console.log(await createTask(process.argv[3]));
        } else if (cmd === 'transit-time') {
            const origin = process.argv[3];
            const destination = process.argv[4];
            const epoch = process.argv[5] ? parseInt(process.argv[5]) : undefined;
            if (!origin || !destination) throw new Error('Usage: transit-time <origin> <destination> [departure_epoch]');
            const minutes = await getTransitTime(origin, destination, epoch);
            console.log(String(minutes));
        } else {
            console.error('Unknown command. Use: calendar-today, calendar-3days, calendar-week, tasks, clear-tasks, create-event <json>, create-task <json>');
            process.exit(1);
        }
    } catch (e) {
        console.error('Error:', e.message);
        process.exit(1);
    }
})();

