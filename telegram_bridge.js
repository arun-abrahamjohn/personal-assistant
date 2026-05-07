const https = require('https');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const envPath = path.join(__dirname, '.env');
const env = {};
fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        env[match[1]] = value.trim();
    }
});

const TOKEN = env.TELEGRAM_BOT_TOKEN;
const ALLOWED_ID = env.TELEGRAM_USER_ID;
const BASE_URL = `https://api.telegram.org/bot${TOKEN}`;

if (!TOKEN || !ALLOWED_ID) {
    console.error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_USER_ID in .env');
    process.exit(1);
}

let lastUpdateId = 0;

// Queue and timing state
const messageQueue = [];
let isProcessing = false;
let processingStartTime = null;
const recentDurations = [];
const MAX_SAMPLES = 10;

// Conversation context
const MAX_HISTORY_PAIRS = 5;
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
let conversationHistory = [];
let lastMessageTime = null;

function checkSessionTimeout() {
    if (lastMessageTime && Date.now() - lastMessageTime > SESSION_TIMEOUT_MS) {
        conversationHistory = [];
        log('Session timeout — context cleared');
    }
    lastMessageTime = Date.now();
}

function getContextBlock() {
    if (conversationHistory.length === 0) return '';
    const lines = conversationHistory
        .map(h => `${h.role === 'user' ? 'Arun' : 'You'}: ${h.text}`)
        .join('\n');
    return `Recent conversation (for context only — do not repeat or summarise this):\n${lines}\n\n`;
}

function addToHistory(userText, assistantText) {
    conversationHistory.push({ role: 'user', text: userText });
    conversationHistory.push({ role: 'assistant', text: assistantText });
    while (conversationHistory.length > MAX_HISTORY_PAIRS * 2) conversationHistory.shift();
}

function log(msg) {
    console.log(`[${new Date().toISOString()}] ${msg}`);
}

function sendMessage(chatId, text) {
    if (!text) return;
    if (text.length > 4000) text = text.slice(0, 3900) + '\n[trimmed]';
    const data = JSON.stringify({ chat_id: chatId, text });
    const req = https.request(`${BASE_URL}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    });
    req.on('response', res => {
        let body = '';
        res.on('data', c => body += c);
        res.on('end', () => { if (res.statusCode !== 200) log(`Telegram error ${res.statusCode}: ${body}`); });
    });
    req.on('error', e => log(`Send error: ${e.message}`));
    req.write(data);
    req.end();
}

function sendAction(chatId, action) {
    const data = JSON.stringify({ chat_id: chatId, action });
    const req = https.request(`${BASE_URL}/sendChatAction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    });
    req.on('error', () => {});
    req.write(data);
    req.end();
}

function poll() {
    https.get(`${BASE_URL}/getUpdates?offset=${lastUpdateId + 1}&timeout=30`, res => {
        let body = '';
        res.on('data', c => body += c);
        res.on('end', () => {
            try {
                const data = JSON.parse(body);
                if (data.ok) {
                    data.result.forEach(update => {
                        lastUpdateId = update.update_id;
                        if (update.message && update.message.from.id.toString() === ALLOWED_ID) {
                            handleMessage(update.message);
                        } else if (update.message) {
                            log(`Ignored message from ${update.message.from.id}`);
                        }
                    });
                }
            } catch (e) {
                log(`Parse error: ${e.message}`);
            }
            poll();
        });
    }).on('error', err => {
        log(`Polling error: ${err.message}`);
        setTimeout(poll, 5000);
    });
}

function stripAnsi(str) {
    return str
        .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
        .replace(/\x1b\][^\x07]*\x07/g, '')
        .replace(/\x1b[()<=>][AB012]?/g, '');
}

const NOISE_PATTERNS = [
    'YOLO mode is enabled',
    'Ripgrep is not available',
    '[initializer] called with enabled=false',
    'EPERM: operation not permitted',
    'Warning: Could not read',
    '256-colour',
    '256-color',
    'colour support',
    'color support',
    'Attempt 1 failed',
    'Attempt 2 failed',
    'Attempt 3 failed',
    'Retrying with backoff',
    'exhausted your capacity',
    'rateLimitExceeded',
    'MODEL_CAPACITY_EXHAUSTED',
    'RESOURCE_EXHAUSTED',
    'No capacity available',
    'GaxiosError',
    'at async ',
    'at Gaxios',
    'at process.process',
    '_GaxiosError',
    'cloudcode-pa.googleapis.com',
    'x-cloudaicompanion',
    '"code": 429',
    '"status": "RESOURCE',
];

function stripMarkdown(str) {
    return str
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/__(.+?)__/g, '$1')
        .replace(/_(.+?)_/g, '$1')
        .replace(/`{1,3}[^`]*`{1,3}/g, '$&'.replace(/`/g, ''))
        .replace(/`(.+?)`/g, '$1')
        .replace(/^\s*[-*]{3,}\s*$/gm, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

function cleanOutput(raw) {
    return stripMarkdown(stripAnsi(raw)
        .split('\n')
        .filter(line => !NOISE_PATTERNS.some(n => line.includes(n)))
        .join('\n'))
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function getAvgDuration() {
    if (recentDurations.length === 0) return null;
    return recentDurations.reduce((a, b) => a + b, 0) / recentDurations.length;
}

function formatEst(seconds) {
    if (seconds < 90) return `~${Math.ceil(seconds)}s`;
    return `~${Math.ceil(seconds / 60)}min`;
}

function handleMessage(message) {
    const text = message.text;
    if (!text) return;
    log(`Received: ${text}`);

    if (isProcessing) {
        messageQueue.push(message);
        const avg = getAvgDuration();
        const elapsed = processingStartTime ? (Date.now() - processingStartTime) / 1000 : 0;
        const remaining = avg ? Math.max(5, avg - elapsed) : null;
        const queuePos = messageQueue.length;
        const totalWait = remaining && avg ? remaining + (queuePos - 1) * avg : null;

        const waitMsg = totalWait
            ? `Queued (#${queuePos}). Est wait: ${formatEst(totalWait)}.`
            : `Queued (#${queuePos}). Will process after current request.`;
        sendMessage(message.chat.id, waitMsg);
        return;
    }

    enqueueAndProcess(message);
}

function enqueueAndProcess(message) {
    isProcessing = true;
    processingStartTime = Date.now();
    checkSessionTimeout();

    const avg = getAvgDuration();
    if (avg) sendMessage(message.chat.id, `On it (est ${formatEst(avg)}).`);

    sendAction(message.chat.id, 'typing');

    const contextBlock = getContextBlock();
    const prompt = `${contextBlock}Current message from Arun: ${message.text}

Read GEMINI.md for context. Identify the intent and load only the single skill file that applies. Do not load skills that are not needed. Respond in plain text only — no markdown, no bold, no headers, no asterisks. This is a phone interface so keep it concise.`;

    const tmpFile = `/tmp/gemini-prompt-${Date.now()}.txt`;
    fs.writeFileSync(tmpFile, prompt);
    const cmd = `/usr/local/bin/gemini --skip-trust --approval-mode yolo -p "" < ${tmpFile}`;

    exec(cmd, { cwd: __dirname, maxBuffer: 1024 * 1024 * 2, shell: '/bin/zsh' }, (error, stdout, stderr) => {
        try { fs.unlinkSync(tmpFile); } catch {}

        const duration = (Date.now() - processingStartTime) / 1000;
        recentDurations.push(duration);
        if (recentDurations.length > MAX_SAMPLES) recentDurations.shift();
        log(`Gemini responded in ${duration.toFixed(2)}s`);
        if (stderr) log(`stderr: ${stderr.slice(0, 200)}`);

        const raw = (stdout || '') + (stderr || '');
        const QUOTA_PATTERNS = ['exhausted your capacity', 'RESOURCE_EXHAUSTED', 'MODEL_CAPACITY_EXHAUSTED', 'rateLimitExceeded', 'TerminalQuotaError'];
        const isQuota = QUOTA_PATTERNS.some(p => raw.includes(p));

        let response;
        if (isQuota) {
            const resetMatch = raw.match(/reset(?:s)? (?:in |after )([\dhms ]+)/i);
            const resetIn = resetMatch ? ` Resets in ${resetMatch[1].trim()}.` : '';
            response = `Gemini quota exhausted.${resetIn} I can't respond until it resets.`;
            log('Quota exhausted — sent quota message to Telegram');
        } else {
            response = cleanOutput(stdout || '');
            if (response) {
                addToHistory(message.text, response);
            } else {
                response = error ? `Something went wrong. Try again.` : 'No response.';
            }
        }

        sendMessage(message.chat.id, response);

        // Process next queued message
        isProcessing = false;
        processingStartTime = null;
        if (messageQueue.length > 0) {
            const next = messageQueue.shift();
            log(`Processing queued message from ${next.chat.id}`);
            enqueueAndProcess(next);
        }
    });
}

log('Telegram bridge started...');
poll();
