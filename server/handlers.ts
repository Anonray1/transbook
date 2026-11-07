import fs from 'fs';
import path from 'path';
import { Resend } from 'resend';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { askAssistant, assistantConfigured, AssistantRequest } from './assistant.js';

// These handlers are shared by the local Express server (server.ts) and the
// Vercel serverless functions (api/*.ts), so both run exactly the same logic.

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: any;
  ip?: string;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
}

function firebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  const config = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  return config.projectId as string;
}

// Only the project ID is needed to verify Firebase ID tokens (no service account required).
if (!getApps().length) initializeApp({ projectId: firebaseProjectId() });

let resend: Resend | null = null;

function getResend() {
  if (!resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn('RESEND_API_KEY is not set. Email sending will be disabled.');
      return null;
    }
    resend = new Resend(apiKey);
  }
  return resend;
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .slice(0, 200);
}

function header(req: ApiRequest, name: string) {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

/** Returns the signed-in Firebase user from the "Authorization: Bearer <idToken>" header, or null. */
async function getUser(req: ApiRequest): Promise<DecodedIdToken | null> {
  const auth = header(req, 'authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  try {
    return await getAuth().verifyIdToken(auth.slice(7));
  } catch {
    return null;
  }
}

function clientKey(req: ApiRequest, user: DecodedIdToken | null) {
  return user?.uid || header(req, 'x-forwarded-for')?.split(',')[0].trim() || req.ip || 'anon';
}

/**
 * Tiny in-memory rate limiter: at most `limit` calls per key per `windowMs`.
 * On Vercel each warm function instance keeps its own count, so this is a best-effort guard.
 */
function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (recent.length >= limit) return false;
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}

const emailLimiter = rateLimiter(10, 60 * 60 * 1000);
const assistantLimiter = rateLimiter(30, 10 * 60 * 1000);

/** POST /api/send-confirmation: signed-in users only, always to their own address. */
export async function handleSendConfirmation(req: ApiRequest, res: ApiResponse) {
  const user = await getUser(req);
  if (!user?.email) {
    return res.status(401).json({ error: 'Sign in required' });
  }
  if (!emailLimiter(user.uid)) {
    return res.status(429).json({ error: 'Too many emails, try again later' });
  }

  const { name, origin, destination, date, seats } = req.body || {};
  const seatList = Array.isArray(seats) ? seats.map(escapeHtml).join(', ') : '';

  const resendClient = getResend();
  if (!resendClient) {
    return res.status(503).json({ error: 'Email service not configured' });
  }

  try {
    const { data, error } = await resendClient.emails.send({
      from: 'TransBook <onboarding@resend.dev>', // You can update this once you verify your domain
      to: [user.email],
      subject: 'Booking Confirmation - TransBook',
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #2563eb;">Booking Confirmed!</h2>
          <p>Hello <strong>${escapeHtml(name)}</strong>,</p>
          <p>Your trip has been successfully booked. Here are your details:</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>Route:</strong> ${escapeHtml(origin)} &rarr; ${escapeHtml(destination)}</p>
            <p style="margin: 5px 0;"><strong>Date:</strong> ${escapeHtml(date)}</p>
            ${seatList ? `<p style="margin: 5px 0;"><strong>Seat(s):</strong> ${seatList}</p>` : ''}
          </div>
          <p>Thank you for choosing TransBook!</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #999;">This is an automated message from your Final Year CS Project.</p>
        </div>
      `,
    });

    if (error) {
      return res.status(400).json({ error });
    }

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/** POST /api/assistant: works for guests too, but rate-limited per user / IP. */
export async function handleAssistant(req: ApiRequest, res: ApiResponse) {
  if (!assistantConfigured()) {
    return res.status(503).json({ error: 'The AI assistant is not configured (missing GEMINI_API_KEY).' });
  }
  const user = await getUser(req);
  if (!assistantLimiter(clientKey(req, user))) {
    return res.status(429).json({ error: "You're sending messages too fast. Please wait a moment." });
  }

  const body = (req.body || {}) as AssistantRequest;
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-10)
    .map(m => ({ role: m.role === 'assistant' ? 'assistant' as const : 'user' as const, text: String(m.text || '').slice(0, 1000) }))
    .filter(m => m.text.trim());
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Message required' });
  }

  const ctx = body.context || ({} as AssistantRequest['context']);
  try {
    const result = await askAssistant({
      messages,
      context: {
        page: String(ctx.page || '/').slice(0, 100),
        signedIn: !!user,
        // Admin status is only trusted as a hint for navigation; the /admin route and Firestore rules still enforce it.
        isAdmin: !!user && !!ctx.isAdmin,
        name: user ? String(ctx.name || '').slice(0, 60) : undefined,
        trips: user && Array.isArray(ctx.trips) ? ctx.trips.slice(0, 40) : [],
        bookings: user && Array.isArray(ctx.bookings) ? ctx.bookings.slice(0, 20) : [],
      },
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error('Assistant error:', err);
    return res.status(502).json({ error: 'The assistant is unavailable right now. Please try again.' });
  }
}

/** Wraps a handler for Vercel: POST only. */
export function postOnly(handler: (req: ApiRequest, res: ApiResponse) => Promise<unknown>) {
  return async (req: ApiRequest, res: ApiResponse) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    return handler(req, res);
  };
}
