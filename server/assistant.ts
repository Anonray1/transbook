import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

// "TransBook Assistant": a Gemini-powered helper that answers questions about the app,
// recommends trips from the live trip list, and can steer the user to the right page.

// Google retires old models and individual models are sometimes overloaded, so we try the preferred
// model first and then fall back through other current Flash models.
const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3.8-flash'];

/** Errors where trying another model makes sense: removed (404), rate-limited (429), overloaded (503) or timed out (504). */
function isRetryable(err: any) {
  return [404, 429, 503, 504].includes(err?.status) ||
    /NOT_FOUND|UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|no longer available|high demand|timed? ?out|abort/i.test(String(err?.message ?? err?.name));
}

let ai: GoogleGenAI | null = null;
function getAI() {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

export interface AssistantTrip {
  id: string;
  origin: string;
  destination: string;
  departureTime: string;
  price: number;
  seatsLeft: number;
  vehicleName?: string;
}

export interface AssistantBooking {
  origin: string;
  destination: string;
  date: string;
  seatNumber: string;
  status: string;
}

export interface AssistantRequest {
  messages: { role: 'user' | 'assistant'; text: string }[];
  context: {
    page: string;
    signedIn: boolean;
    isAdmin: boolean;
    name?: string;
    trips: AssistantTrip[];
    bookings: AssistantBooking[];
  };
}

export type AssistantAction =
  | { type: 'none' }
  | { type: 'navigate'; path: string }
  | { type: 'search_trips'; origin?: string; destination?: string }
  | { type: 'open_trip'; tripId: string };

export interface AssistantReply {
  reply: string;
  action: AssistantAction;
  suggestions: string[];
}

const USER_PAGES = ['/', '/login', '/register', '/dashboard', '/dashboard?view=history', '/profile'];
const ADMIN_PAGES = ['/admin'];

function systemPrompt(ctx: AssistantRequest['context']) {
  const pages = ctx.isAdmin ? [...USER_PAGES, ...ADMIN_PAGES] : USER_PAGES;
  return `You are "TransBook Assistant", the friendly in-app helper for TransBook, a transport (bus/car/van) booking web app.
Today is ${new Date().toISOString().slice(0, 10)}. All prices are in Nigerian Naira; always write them like ₦25,000.

HOW THE APP WORKS
- "/" landing page. "/register" create an account, "/login" sign in.
- "/dashboard" → "Book a Ride" tab: search by origin and destination, pick a trip, choose seats on the seat map, click "Proceed to Payment", confirm (payment is a demo), then a digital ticket is created and a confirmation email is sent.
- "/dashboard?view=history" → "My Trips" tab: see bookings, open a ticket, cancel a booking (its seat is released).
- "/profile": change display name.
- "/admin" (admins only): dashboard charts, manage bookings (confirm/delete), vehicles, and trips.

CURRENT USER
- Page: ${ctx.page}. Signed in: ${ctx.signedIn}. Admin: ${ctx.isAdmin}.${ctx.name ? ` Name: ${ctx.name}.` : ''}

LIVE UPCOMING TRIPS (only these exist; never invent trips, prices, times or IDs)
${ctx.trips.length ? JSON.stringify(ctx.trips) : ctx.signedIn ? '(no upcoming trips right now)' : '(user must sign in to see trips)'}

USER'S BOOKINGS
${ctx.bookings.length ? JSON.stringify(ctx.bookings) : '(none)'}

RULES
- Be concise (at most ~80 words), warm and practical. Use plain text, no markdown tables.
- Only answer questions about travel, bookings and using TransBook. Politely decline anything unrelated.
- You cannot book, cancel or pay yourself; guide the user and use an action to take them to the right place.
- Actions: "navigate" with one of these paths only: ${pages.join(', ')}; "search_trips" with origin/destination to pre-fill the search; "open_trip" with an exact trip id from the list to open its seat map; otherwise "none".
- If the user isn't signed in and wants to book, send them to /register or /login.
- Offer 2-3 short follow-up suggestions the user could tap (each under 40 characters).`;
}

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    action: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, enum: ['none', 'navigate', 'search_trips', 'open_trip'] },
        path: { type: Type.STRING },
        origin: { type: Type.STRING },
        destination: { type: Type.STRING },
        tripId: { type: Type.STRING },
      },
      required: ['type'],
    },
    suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['reply', 'action', 'suggestions'],
};

/** Drops anything the model returns that the app can't safely act on. */
function sanitizeAction(raw: any, ctx: AssistantRequest['context']): AssistantAction {
  const pages = ctx.isAdmin ? [...USER_PAGES, ...ADMIN_PAGES] : USER_PAGES;
  switch (raw?.type) {
    case 'navigate':
      return pages.includes(raw.path) ? { type: 'navigate', path: raw.path } : { type: 'none' };
    case 'search_trips':
      return { type: 'search_trips', origin: String(raw.origin || '').slice(0, 60), destination: String(raw.destination || '').slice(0, 60) };
    case 'open_trip':
      return ctx.trips.some(t => t.id === raw.tripId) ? { type: 'open_trip', tripId: raw.tripId } : { type: 'none' };
    default:
      return { type: 'none' };
  }
}

export function assistantConfigured() {
  return !!process.env.GEMINI_API_KEY;
}

export async function askAssistant(req: AssistantRequest): Promise<AssistantReply> {
  const client = getAI();
  if (!client) throw new Error('GEMINI_API_KEY is not set');

  const contents = req.messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text }],
  }));

  const generate = (model: string) => client.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: systemPrompt(req.context),
      responseMimeType: 'application/json',
      responseSchema,
      temperature: 0.4,
      // Short chat answers don't need deep reasoning; this keeps replies fast.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      // Fail fast (one attempt, 12s) and let our own fallback try the next model,
      // instead of the SDK's default of 5 slow retries on an overloaded model.
      httpOptions: { timeout: 12000, retryOptions: { attempts: 1 } },
    },
  });

  const preferred = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const models = [preferred, ...FALLBACK_MODELS.filter(m => m !== preferred)];
  let response;
  for (const [i, model] of models.entries()) {
    try {
      response = await generate(model);
      break;
    } catch (err: any) {
      if (!isRetryable(err) || i === models.length - 1) throw err;
      console.warn(`Gemini model "${model}" failed (${err?.status ?? 'error'}), trying "${models[i + 1]}".`);
    }
  }
  if (!response) throw new Error('No Gemini response');

  const parsed = JSON.parse(response.text || '{}');
  return {
    reply: String(parsed.reply || "Sorry, I didn't catch that. Could you rephrase?"),
    action: sanitizeAction(parsed.action, req.context),
    suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3).map((s: unknown) => String(s).slice(0, 60)) : [],
  };
}
