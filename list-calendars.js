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

async function listCalendars() {
    const auth = getAuth();
    const cal = google.calendar({ version: 'v3', auth });
    const res = await cal.calendarList.list();
    return res.data.items || [];
}

listCalendars().then(list => {
    list.forEach(c => console.log(`${c.id} - ${c.summary}`));
}).catch(err => {
    console.error(err);
    process.exit(1);
});
