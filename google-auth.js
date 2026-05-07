#!/usr/bin/env node
// Run once to get a refresh token: node google-auth.js
const { google } = require('googleapis');
const http = require('http');
const path = require('path');
const fs = require('fs');
const url = require('url');

const CREDS_FILE = path.join(__dirname, 'client_secret_262674363397-oi3m0rvdahmr5oevvf2ug35lmt5sg43t.apps.googleusercontent.com.json');
const ENV_FILE = path.join(__dirname, '.env');

const creds = JSON.parse(fs.readFileSync(CREDS_FILE)).installed;
const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    'http://localhost:3000'
);

const SCOPES = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/tasks.readonly',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/tasks'
];

const authUrl = oauth2Client.generateAuthUrl({ access_type: 'offline', scope: SCOPES, prompt: 'consent' });

console.log('\nOpen this URL in your browser:\n');
console.log(authUrl);
console.log('\nWaiting for callback on http://localhost:3000 ...\n');

const server = http.createServer(async (req, res) => {
    const qs = url.parse(req.url, true).query;
    if (!qs.code) { res.end('No code'); return; }

    res.end('<html><body><h2>Auth complete. You can close this tab.</h2></body></html>');
    server.close();

    const { tokens } = await oauth2Client.getToken(qs.code);

    // Read existing .env, strip old google lines, append new ones
    let existing = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf-8') : '';
    existing = existing.split('\n')
        .filter(l => !l.startsWith('GOOGLE_CLIENT_ID=') && !l.startsWith('GOOGLE_CLIENT_SECRET=') && !l.startsWith('GOOGLE_REFRESH_TOKEN='))
        .join('\n').trim();

    const newLines = [
        `GOOGLE_CLIENT_ID="${creds.client_id}"`,
        `GOOGLE_CLIENT_SECRET="${creds.client_secret}"`,
        `GOOGLE_REFRESH_TOKEN="${tokens.refresh_token}"`
    ].join('\n');

    fs.writeFileSync(ENV_FILE, existing + '\n' + newLines + '\n');
    console.log('Done. Refresh token saved to .env');
    process.exit(0);
});

server.listen(3000);
