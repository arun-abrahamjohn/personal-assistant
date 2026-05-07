const { google } = require('googleapis');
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

async function checkDay(year, month, day) {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    const timeMin = new Date(year, month - 1, day, 0, 0, 0).toISOString();
    const timeMax = new Date(year, month - 1, day, 23, 59, 59).toISOString();

    const res = await cal.events.list({
        calendarId: 'primary',
        timeMin,
        timeMax,
        singleEvents: true,
        timeZone: 'Europe/Amsterdam'
    });

    return res.data.items || [];
}

const [,, y, m, d] = process.argv;
if (!y || !m || !d) {
    console.error('Usage: node find-event.js <year> <month> <day>');
    process.exit(1);
}

checkDay(parseInt(y), parseInt(m), parseInt(d)).then(events => {
    console.log(JSON.stringify(events, null, 2));
}).catch(err => {
    console.error(err);
    process.exit(1);
});
