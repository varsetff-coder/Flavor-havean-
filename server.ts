import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FIREBASE_PROJECT_ID = 'flavor-havean';
const ADMIN_FALLBACK_EMAIL = 'amd968674@gmail.com';
const ADMIN_PHONE_EMAIL_REGEX = /^admin_01[3-9][0-9]{8}@flavorheaven\.app$/;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));

interface VerifiedTokenPayload {
  uid: string;
  email: string;
  emailVerified: boolean;
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase signing certificates');
  }
  const data = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = data;
  certsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function base64UrlDecode(input: string): Buffer {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedTokenPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
      return null;
    }

    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signature = base64UrlDecode(sigB64);
    if (!verifier.verify(cert, signature)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

function isAdminUser(user: VerifiedTokenPayload): boolean {
  if (!user.email) return false;
  if (ADMIN_PHONE_EMAIL_REGEX.test(user.email)) return true;
  if (user.email === ADMIN_FALLBACK_EMAIL && user.emailVerified) return true;
  return false;
}

const rateBucket = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_KEY = 15;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = rateBucket.get(key) || [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_LIMIT_PER_KEY) {
    rateBucket.set(key, active);
    return false;
  }
  active.push(now);
  rateBucket.set(key, active);

  // Periodic map pruning to keep memory bounded
  if (rateBucket.size > 2000) {
    for (const [k, list] of rateBucket.entries()) {
      const kept = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (kept.length === 0) rateBucket.delete(k);
      else rateBucket.set(k, kept);
    }
  }
  return true;
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

const BOT_TOKEN_REGEX = /^\d{5,20}:[A-Za-z0-9_-]{20,100}$/;
const CHAT_ID_REGEX = /^-?\d{5,20}$/;

function getTelegramCredentials(): { token: string; chatId: string } | null {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) return null;
  if (!BOT_TOKEN_REGEX.test(token) || !CHAT_ID_REGEX.test(chatId)) return null;
  return { token, chatId };
}

async function authenticateRequest(
  req: Request,
  res: Response
): Promise<VerifiedTokenPayload | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid session' });
    return null;
  }
  return verified;
}

app.get('/api/telegram-status', async (req: Request, res: Response) => {
  const user = await authenticateRequest(req, res);
  if (!user) return;
  if (!isAdminUser(user)) {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  res.json({ configured: getTelegramCredentials() !== null });
});

app.post('/api/notify-admin', async (req: Request, res: Response) => {
  const user = await authenticateRequest(req, res);
  if (!user) return;

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(`ip:${clientIp}`) || !checkRateLimit(`uid:${user.uid}`)) {
    res.status(429).json({ error: 'Too many alerts sent. Please wait a minute.' });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
    string,
    unknown
  >;
  const eventType = cleanText(body.eventType, 20);
  if (
    eventType !== 'order' &&
    eventType !== 'payment' &&
    eventType !== 'message' &&
    eventType !== 'test'
  ) {
    res.status(400).json({ error: 'Invalid alert type' });
    return;
  }

  if (eventType === 'test' && !isAdminUser(user)) {
    res.status(403).json({ error: 'Admin access required for test alerts' });
    return;
  }

  const creds = getTelegramCredentials();
  if (!creds) {
    if (eventType === 'test') {
      res.status(400).json({
        sent: false,
        configured: false,
        error: 'Telegram secrets are not configured yet.',
      });
      return;
    }
    res.json({ sent: false, configured: false });
    return;
  }

  const orderId = cleanText(body.orderId, 40);
  const customerName = cleanText(body.customerName, 80);
  const customerPhone = cleanText(body.customerPhone, 20);
  const orderType = cleanText(body.orderType, 30);
  const addressText = cleanText(body.addressText, 260);
  const itemsSummary = cleanText(body.itemsSummary, 400);
  const paymentMethod = cleanText(body.paymentMethod, 30);
  const senderNumber = cleanText(body.senderNumber, 24);
  const trxId = cleanText(body.trxId, 60);
  const messageText = cleanText(body.messageText, 500);
  const totalNum =
    typeof body.total === 'number' && Number.isFinite(body.total) && body.total >= 0
      ? Math.round(body.total)
      : 0;

  let lines: string[] = [];
  if (eventType === 'order') {
    lines = [
      `🔔 নতুন অর্ডার এসেছে! #${orderId}`,
      customerName ? `👤 গ্রাহক: ${customerName}` : '',
      customerPhone ? `📞 ফোন: ${customerPhone}` : '',
      orderType ? `🛍️ ধরন: ${orderType}` : '',
      totalNum > 0 ? `💰 মোট: ৳${totalNum}` : '',
      itemsSummary ? `🍽️ আইটেম: ${itemsSummary}` : '',
      addressText ? `📍 ঠিকানা: ${addressText}` : '',
      'অ্যাডমিন ড্যাশবোর্ডে ঢুকে অর্ডারটি গ্রহণ করুন।',
    ];
  } else if (eventType === 'payment') {
    lines = [
      `💳 পেমেন্ট তথ্য জমা হয়েছে! #${orderId}`,
      paymentMethod ? `মাধ্যম: ${paymentMethod}` : '',
      senderNumber ? `নম্বর: ${senderNumber}` : '',
      trxId ? `TrxID: ${trxId}` : '',
      totalNum > 0 ? `পরিমাণ: ৳${totalNum}` : '',
      'টাকা নিশ্চিত করে ড্যাশবোর্ডে Verify করুন।',
    ];
  } else if (eventType === 'message') {
    lines = [
      `💬 কাস্টমারের নতুন মেসেজ! #${orderId}`,
      customerName ? `👤 গ্রাহক: ${customerName}` : '',
      messageText ? `মেসেজ: ${messageText}` : '',
    ];
  } else {
    lines = [
      '✅ Flavor Heaven টেলিগ্রাম অ্যালার্ট চালু আছে!',
      'এখন ফোন লক থাকলেও বা ব্রাউজার বন্ধ থাকলেও নতুন অর্ডার, পেমেন্ট ও মেসেজের অ্যালার্ট এখানে পাবেন।',
    ];
  }

  const text = lines.filter(Boolean).join('\n');
  const telegramUrl = `https://api.telegram.org/bot${creds.token}/sendMessage`;

  try {
    const tgResp = await fetch(telegramUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: creds.chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!tgResp.ok) {
      res.status(502).json({
        sent: false,
        configured: true,
        error: 'Telegram rejected the alert. Please verify the bot token and chat ID.',
      });
      return;
    }

    res.json({ sent: true, configured: true });
  } catch {
    res.status(502).json({
      sent: false,
      configured: true,
      error: 'Could not reach Telegram right now.',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Flavor Heaven server listening on port ${PORT}`);
  });
}

void startServer();
