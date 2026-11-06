import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Send, X, Bot, Loader2 } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { Booking, Trip } from '../types';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

type AssistantAction =
  | { type: 'none' }
  | { type: 'navigate'; path: string }
  | { type: 'search_trips'; origin?: string; destination?: string }
  | { type: 'open_trip'; tripId: string };

const STARTERS_SIGNED_IN = ['Show me trips this week', 'How do I book a seat?', 'Cancel my booking'];
const STARTERS_GUEST = ['What is TransBook?', 'How do I create an account?', 'How does booking work?'];

export default function AIAssistant() {
  const { user, profile, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  // Give the assistant the same data the user can already see: upcoming trips and their own bookings.
  const loadContext = async () => {
    if (!user) return { trips: [], bookings: [] };
    const [tripSnap, bookingSnap] = await Promise.all([
      getDocs(collection(db, 'trips')),
      getDocs(query(collection(db, 'bookings'), where('userId', '==', user.uid))),
    ]);
    const now = Date.now();
    const trips = tripSnap.docs
      .map(d => ({ id: d.id, ...d.data() } as Trip))
      .filter(t => new Date(t.departureTime).getTime() > now && (!t.status || t.status === 'scheduled'))
      .sort((a, b) => a.departureTime.localeCompare(b.departureTime))
      .slice(0, 40)
      .map(t => ({
        id: t.id!,
        origin: t.origin,
        destination: t.destination,
        departureTime: t.departureTime,
        price: t.price,
        seatsLeft: t.availableSeats?.length ?? 0,
        vehicleName: t.vehicleName,
      }));
    const bookings = bookingSnap.docs
      .map(d => d.data() as Booking)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20)
      .map(b => ({ origin: b.origin, destination: b.destination, date: b.date, seatNumber: b.seatNumber, status: b.status }));
    return { trips, bookings };
  };

  const runAction = (action: AssistantAction) => {
    switch (action.type) {
      case 'navigate':
        navigate(action.path);
        break;
      case 'search_trips': {
        const params = new URLSearchParams();
        params.set('from', action.origin || '');
        params.set('to', action.destination || '');
        navigate(`/dashboard?${params}`);
        break;
      }
      case 'open_trip':
        navigate(`/dashboard?trip=${encodeURIComponent(action.tripId)}`);
        break;
    }
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const history: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(history);
    setInput('');
    setSuggestions([]);
    setSending(true);

    try {
      const { trips, bookings } = await loadContext();
      const token = user ? await user.getIdToken() : null;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          messages: history.slice(-10),
          context: { page: location.pathname, isAdmin, name: profile?.name, trips, bookings },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');

      setMessages(m => [...m, { role: 'assistant', text: data.reply }]);
      setSuggestions(data.suggestions || []);
      if (data.action) runAction(data.action);
    } catch (err) {
      setMessages(m => [...m, { role: 'assistant', text: err instanceof Error ? err.message : 'Something went wrong.' }]);
    } finally {
      setSending(false);
    }
  };

  const starters = user ? STARTERS_SIGNED_IN : STARTERS_GUEST;
  const chips = messages.length === 0 ? starters : suggestions;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed ${user ? 'bottom-36' : 'bottom-24'} sm:bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 h-[32rem] max-h-[calc(100vh-8rem)] flex flex-col bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-2xl overflow-hidden`}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-blue-600 text-white">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                <div>
                  <div className="font-bold leading-tight">TransBook Assistant</div>
                  <div className="text-[10px] uppercase tracking-widest opacity-80">AI travel helper</div>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-white/20" aria-label="Close assistant">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <div className="flex gap-2">
                  <Bot className="h-6 w-6 shrink-0 text-blue-600" />
                  <div className="bg-neutral-100 dark:bg-neutral-900 rounded-2xl rounded-tl-sm px-4 py-2 text-sm text-neutral-800 dark:text-neutral-200">
                    Hi{profile?.name ? ` ${profile.name.split(' ')[0]}` : ''}! I can find trips, explain how booking works, and take you to the right page. What do you need?
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : ''}`}>
                  {m.role === 'assistant' && <Bot className="h-6 w-6 shrink-0 text-blue-600" />}
                  <div className={`max-w-[80%] whitespace-pre-wrap px-4 py-2 text-sm rounded-2xl ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 rounded-tl-sm'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex gap-2 items-center text-neutral-400 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
                </div>
              )}
            </div>

            {chips.length > 0 && !sending && (
              <div className="flex flex-wrap gap-2 px-4 pb-2">
                {chips.map(s => (
                  <button key={s} onClick={() => send(s)} className="text-xs px-3 py-1.5 rounded-full border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950">
                    {s}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={e => { e.preventDefault(); send(input); }} className="flex items-center gap-2 p-3 border-t border-neutral-200 dark:border-neutral-800">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Ask about trips, bookings…"
                maxLength={1000}
                className="flex-1 px-4 py-2.5 text-sm bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
              />
              <button type="submit" disabled={sending || !input.trim()} className="p-2.5 rounded-xl bg-blue-600 text-white disabled:opacity-40 hover:bg-blue-700" aria-label="Send">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen(o => !o)}
        className={`fixed ${user ? 'bottom-20' : 'bottom-6'} sm:bottom-6 right-4 sm:right-6 z-50 h-14 w-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-600/30 flex items-center justify-center active:scale-95 transition-all`}
        aria-label={open ? 'Close assistant' : 'Open AI assistant'}
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
      </button>
    </>
  );
}
