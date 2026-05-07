#!/usr/bin/env node
const https = require('https');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const DIR = __dirname;
const ENV_FILE = path.join(DIR, '.env');
const env = {};
fs.readFileSync(ENV_FILE, 'utf-8').split('\n').forEach(line => {
    const m = line.match(/^\s*([\w]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m) env[m[1]] = m[2];
});

const TOKEN = env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = env.TELEGRAM_USER_ID;

function log(msg) { console.log(`[${new Date().toISOString()}] ${msg}`); }

function sendTelegram(text) {
    // Split only when necessary, at paragraph boundaries, max 4000 chars per chunk
    const chunks = [];
    let remaining = text.trim();
    while (remaining.length > 4000) {
        let cut = remaining.lastIndexOf('\n\n', 4000);
        if (cut < 2000) cut = remaining.lastIndexOf('\n', 4000);
        if (cut < 1) cut = 4000;
        chunks.push(remaining.slice(0, cut).trim());
        remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);

    for (const chunk of chunks) {
        const data = JSON.stringify({ chat_id: CHAT_ID, text: chunk });
        const req = https.request(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
        });
        req.on('error', e => log(`Telegram error: ${e.message}`));
        req.write(data);
        req.end();
    }
}

function run(cmd) {
    return new Promise((resolve) => {
        exec(cmd, { cwd: DIR }, (err, stdout, stderr) => {
            resolve((stdout || '') + (stderr || ''));
        });
    });
}

function readSkill(name) {
    try { return fs.readFileSync(path.join(DIR, 'skills', name), 'utf-8'); } catch { return ''; }
}

async function fetchWeather() {
    return new Promise((resolve) => {
        https.get('https://wttr.in/Diemen,Netherlands?format=j1', { headers: { 'User-Agent': 'curl/7.0' } }, res => {
            let body = '';
            res.on('data', c => body += c);
            res.on('end', () => {
                try {
                    const w = JSON.parse(body);
                    const cur = w.current_condition[0];
                    const today = w.weather[0];
                    const lines = [
                        `Current: ${cur.temp_C}°C (feels like ${cur.FeelsLikeC}°C), ${cur.weatherDesc[0].value}`,
                        `Wind: ${cur.windspeedKmph} km/h. Humidity: ${cur.humidity}%`,
                        `Today: High ${today.maxtempC}°C / Low ${today.mintempC}°C`,
                    ];
                    // Next 3 days worth flagging
                    for (let i = 1; i <= 2; i++) {
                        const d = w.weather[i];
                        if (d) lines.push(`${d.date}: High ${d.maxtempC}°C / Low ${d.mintempC}°C, ${d.hourly[4]?.weatherDesc[0]?.value || ''}`);
                    }
                    resolve(lines.join('\n'));
                } catch { resolve('Weather data unavailable.'); }
            });
        }).on('error', () => resolve('Weather data unavailable.'));
    });
}

(async () => {
    log('Morning briefing started');

    const [weather, calToday, cal3days, tasks] = await Promise.all([
        fetchWeather(),
        run(`${process.execPath} ${path.join(DIR, 'google-api.js')} calendar-today`),
        run(`${process.execPath} ${path.join(DIR, 'google-api.js')} calendar-3days`),
        run(`${process.execPath} ${path.join(DIR, 'google-api.js')} tasks`)
    ]);

    const today = new Date().toLocaleDateString('en-NL', {
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Amsterdam'
    });

    const prompt = `You are delivering the morning briefing for Arun Abraham John in Diemen, Netherlands. Today is ${today}. Load and follow skills/morning-briefing.md exactly.

Pre-fetched data — use directly, do not re-fetch:

WEATHER:
${weather.trim()}

TODAY'S CALENDAR:
${calToday.trim()}

NEXT 3 DAYS CALENDAR:
${cal3days.trim()}

OPEN TASKS:
${tasks.trim()}

Use web search for trends (5 areas), Bible passage text, and One Piece quote verification. Keep each section tight — the full briefing should be readable in under 3 minutes. Do not introduce the briefing. Start directly with the date and weather.`;

    log('Calling Gemini for briefing...');

    const escaped = prompt.replace(/"/g, '\\"').replace(/`/g, '\\`').replace(/\$/g, '\\$');
    const cmd = `/usr/local/bin/gemini --skip-trust --approval-mode yolo -p "${escaped}"`;

    exec(cmd, { cwd: DIR, maxBuffer: 1024 * 1024 * 5 }, (err, stdout, stderr) => {
        const raw = (stdout || '') + '\n' + (stderr || '');

        const QUOTA_PATTERNS = ['exhausted your capacity', 'RESOURCE_EXHAUSTED', 'MODEL_CAPACITY_EXHAUSTED', 'rateLimitExceeded', 'TerminalQuotaError'];
        const isQuota = QUOTA_PATTERNS.some(p => raw.includes(p));
        if (isQuota) {
            const resetMatch = raw.match(/reset(?:s)? (?:in |after )([\dhms ]+)/i);
            const resetIn = resetMatch ? ` Resets in ${resetMatch[1].trim()}.` : '';
            log('Quota exhausted \u2014 sending quota message to Telegram');
            sendTelegram(`No morning briefing today \u2014 Gemini quota exhausted.${resetIn}`);
            return;
        }

        let response = raw.trim();
        response = response.split('\n').filter(line => {
            const noise = ['YOLO mode', 'Ripgrep is not available', '[initializer]', 'EPERM:', 'Attempt ', 'Retrying after', 'exhausted'];
            return !noise.some(n => line.includes(n));
        }).join('\n').trim();
        response = response.replace(/\[[0-9;]*m/g, '');

        if (!response) {
            response = err ? `Briefing failed: ${err.message}` : 'Briefing returned no output.';
        }

        log(`Briefing ready (${response.length} chars), sending to Telegram`);
        sendTelegram(response);
    });
})();
