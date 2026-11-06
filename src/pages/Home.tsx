import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, query, where, onSnapshot, orderBy, doc, runTransaction } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { cancelBookingAndFreeSeat } from '../bookingService';
import { formatNaira } from '../currency';
import { toast } from '../components/Toaster';
import { useAuth } from '../AuthContext';
import { Booking, Trip } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import {
  MapPin, Calendar as CalendarIcon, CheckCircle2, Clock, Bus, Search, ArrowRight, ArrowLeft,
  X, Trash2, Ticket, Wallet, Armchair, ArrowUpDown, CreditCard, Landmark, Smartphone, Printer,
  Sparkles, Route
} from 'lucide-react';
import { format, formatDistanceToNowStrict, isSameDay } from 'date-fns';

const card = 'bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-2xl';
const inputCls = 'w-full pl-11 pr-4 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:text-white';

const isUpcoming = (iso: string) => new Date(iso).getTime() > Date.now();
const seatNum = (s: string) => parseInt(s.replace(/\D/g, ''), 10) || 0;
const ticketRef = (b: Booking) => `TB-${(b.id || '').slice(0, 8).toUpperCase()}`;

function StatusBadge({ status }: { status: Booking['status'] | 'completed' }) {
  const styles: Record<string, string> = {
    confirmed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    pending: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    cancelled: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    completed: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
  };
  return <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${styles[status]}`}>{status}</span>;
}

function StatCard({ icon: Icon, label, value, hint, accent }: { icon: typeof Bus; label: string; value: React.ReactNode; hint?: string; accent: string }) {
  return (
    <div className={`${card} p-5 flex items-start gap-4`}>
      <div className={`h-11 w-11 shrink-0 rounded-xl flex items-center justify-center ${accent}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</div>
        <div className="text-xl font-bold text-neutral-900 dark:text-white truncate">{value}</div>
        {hint && <div className="text-xs text-neutral-400 truncate">{hint}</div>}
      </div>
    </div>
  );
}

/** One booking in "My Trips", styled like a ticket stub. */
function BookingCard({ booking, onViewTicket, onCancel }: {
  booking: Booking;
  onViewTicket: (b: Booking) => void;
  onCancel: (b: Booking) => Promise<void>;
  key?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const date = new Date(booking.date);
  const upcoming = isUpcoming(booking.date);
  const canCancel = upcoming && booking.status !== 'cancelled';
  const status = booking.status !== 'cancelled' && !upcoming ? 'completed' : booking.status;

  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`${card} overflow-hidden flex`}>
      <div className={`w-20 sm:w-24 shrink-0 flex flex-col items-center justify-center py-4 ${booking.status === 'cancelled' ? 'bg-neutral-100 dark:bg-neutral-900 text-neutral-400' : 'bg-blue-600 text-white'}`}>
        <div className="text-xs font-semibold uppercase opacity-80">{format(date, 'MMM')}</div>
        <div className="text-3xl font-extrabold leading-none">{format(date, 'd')}</div>
        <div className="text-xs opacity-80 mt-1">{format(date, 'EEE')}</div>
      </div>
      <div className="flex-1 p-4 sm:p-5 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white">
              <span className="truncate">{booking.origin}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />
              <span className="truncate">{booking.destination}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {format(date, 'h:mm a')}</span>
              <span className="flex items-center gap-1"><Armchair className="h-3.5 w-3.5" /> Seat {booking.seatNumber}</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">{formatNaira(booking.price)}</span>
            </div>
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          {booking.status !== 'cancelled' && (
            <button onClick={() => onViewTicket(booking)} className="px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90">
              <Ticket className="h-3.5 w-3.5" /> View ticket
            </button>
          )}
          {canCancel && !confirming && (
            <button onClick={() => setConfirming(true)} className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-red-600 text-xs font-semibold flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30">
              <Trash2 className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
          {confirming && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-red-600 font-medium">Cancel this booking and release seat {booking.seatNumber}?</span>
              <button
                disabled={busy}
                onClick={async () => { setBusy(true); try { await onCancel(booking); } finally { setBusy(false); setConfirming(false); } }}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? 'Cancelling…' : 'Yes, cancel'}
              </button>
              <button onClick={() => setConfirming(false)} className="px-3 py-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900">Keep it</button>
            </div>
          )}
          {upcoming && booking.status !== 'cancelled' && !confirming && (
            <span className="ml-auto text-xs text-blue-600 dark:text-blue-400 font-medium">Departs in {formatDistanceToNowStrict(date)}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/** Bus-shaped seat map: two seats, an aisle, two seats per row. */
function SeatMap({ trip, selected, onToggle }: { trip: Trip; selected: string[]; onToggle: (seat: string) => void }) {
  const seats = [...trip.availableSeats, ...trip.bookedSeats].sort((a, b) => seatNum(a) - seatNum(b));
  const rows: string[][] = [];
  for (let i = 0; i < seats.length; i += 4) rows.push(seats.slice(i, i + 4));

  const seatBtn = (seat: string) => {
    const booked = trip.bookedSeats.includes(seat);
    const isSelected = selected.includes(seat);
    return (
      <button
        key={seat}
        disabled={booked}
        onClick={() => onToggle(seat)}
        title={booked ? `${seat} is taken` : seat}
        className={`h-10 w-10 rounded-t-xl rounded-b-md text-[11px] font-semibold border-2 transition-all ${
          booked ? 'bg-neutral-200 dark:bg-neutral-800 border-transparent text-neutral-400 cursor-not-allowed line-through' :
          isSelected ? 'bg-blue-600 border-blue-600 text-white scale-105 shadow-md shadow-blue-600/30' :
          'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-blue-500'
        }`}
      >
        {seat.replace(/^S/, '')}
      </button>
    );
  };

  return (
    <div>
      <div className="mx-auto w-fit rounded-[2rem] border-2 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 px-5 pt-4 pb-5">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-dashed border-neutral-300 dark:border-neutral-700 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          <span>Front</span>
          <div className="h-8 w-8 rounded-full border-2 border-neutral-300 dark:border-neutral-700 flex items-center justify-center" title="Driver">
            <div className="h-3 w-3 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          </div>
        </div>
        <div className="space-y-2">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              {row.slice(0, 2).map(seatBtn)}
              <div className="w-6" />
              {row.slice(2, 4).map(seatBtn)}
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-center gap-5 mt-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-neutral-300 dark:border-neutral-700" /> Free</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-blue-600" /> Yours</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-neutral-200 dark:bg-neutral-800" /> Taken</span>
      </div>
    </div>
  );
}

function DigitalTicket({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const date = new Date(booking.date);
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-neutral-950/70 backdrop-blur-sm print:static print:bg-white"
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }} animate={{ scale: 1, y: 0 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-neutral-950 rounded-3xl overflow-hidden shadow-2xl relative"
      >
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white">
          <div className="flex justify-between items-start mb-6">
            <div>
              <div className="text-xs font-medium opacity-75">Boarding pass</div>
              <div className="text-xl font-extrabold flex items-center gap-2"><Bus className="h-5 w-5" /> TransBook</div>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 print:hidden" aria-label="Close ticket"><X className="h-4 w-4" /></button>
          </div>
          <div className="flex justify-between items-end gap-4">
            <div className="min-w-0">
              <div className="text-xs opacity-75">From</div>
              <div className="text-2xl font-extrabold truncate">{booking.origin}</div>
            </div>
            <ArrowRight className="h-5 w-5 opacity-70 shrink-0 mb-1.5" />
            <div className="min-w-0 text-right">
              <div className="text-xs opacity-75">To</div>
              <div className="text-2xl font-extrabold truncate">{booking.destination}</div>
            </div>
          </div>
        </div>

        <div className="relative h-6">
          <div className="absolute -left-3 top-0 h-6 w-6 rounded-full bg-neutral-950/70" />
          <div className="absolute -right-3 top-0 h-6 w-6 rounded-full bg-neutral-950/70" />
          <div className="absolute left-5 right-5 top-1/2 border-t-2 border-dashed border-neutral-200 dark:border-neutral-800" />
        </div>

        <div className="px-6 pb-6 space-y-5">
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="col-span-2"><div className="text-xs text-neutral-400">Passenger</div><div className="font-semibold text-neutral-900 dark:text-white truncate">{booking.userName}</div></div>
            <div><div className="text-xs text-neutral-400">Seat</div><div className="font-bold text-blue-600 dark:text-blue-400">{booking.seatNumber}</div></div>
            <div className="col-span-2"><div className="text-xs text-neutral-400">Date</div><div className="font-semibold text-neutral-900 dark:text-white">{format(date, 'EEE, d MMM yyyy')}</div></div>
            <div><div className="text-xs text-neutral-400">Departs</div><div className="font-semibold text-neutral-900 dark:text-white">{format(date, 'h:mm a')}</div></div>
            <div className="col-span-2"><div className="text-xs text-neutral-400">Fare</div><div className="font-semibold text-neutral-900 dark:text-white">{formatNaira(booking.price)}</div></div>
            <div><div className="text-xs text-neutral-400">Status</div><div className="font-semibold capitalize text-emerald-600">{booking.status}</div></div>
          </div>

          <div className="flex flex-col items-center pt-4 border-t border-neutral-100 dark:border-neutral-900">
            <div className="p-3 bg-white rounded-2xl border border-neutral-200">
              <QRCodeSVG value={`TRANSBOOK:${booking.id}`} size={132} level="M" />
            </div>
            <div className="mt-2 text-xs font-mono font-semibold text-neutral-500 tracking-wider">{ticketRef(booking)}</div>
            <p className="text-xs text-neutral-400 mt-1 text-center">Show this code at the park when boarding.</p>
          </div>

          <button onClick={() => window.print()} className="w-full py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-semibold text-neutral-700 dark:text-neutral-300 flex items-center justify-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 print:hidden">
            <Printer className="h-4 w-4" /> Print ticket
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

type PayMethod = 'card' | 'transfer' | 'ussd';
const PAY_METHODS: { id: PayMethod; label: string; icon: typeof CreditCard }[] = [
  { id: 'card', label: 'Debit card', icon: CreditCard },
  { id: 'transfer', label: 'Bank transfer', icon: Landmark },
  { id: 'ussd', label: 'USSD', icon: Smartphone },
];

export default function Home() {
  const { user, profile } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [searchOrigin, setSearchOrigin] = useState('');
  const [searchDestination, setSearchDestination] = useState('');
  const [searchDate, setSearchDate] = useState('');
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [bookingStep, setBookingStep] = useState<'seats' | 'payment' | 'done'>('seats');
  const [payMethod, setPayMethod] = useState<PayMethod>('card');
  const [lastBooked, setLastBooked] = useState<{ seats: string[]; trip: Trip } | null>(null);
  const [loading, setLoading] = useState(false);
  const [tripsLoading, setTripsLoading] = useState(true);
  // The active tab lives in the URL (?view=history), so links, the back button and the mobile nav all work.
  const [searchParams, setSearchParams] = useSearchParams();
  const view: 'history' | 'booking' = searchParams.get('view') === 'history' ? 'history' : 'booking';
  const setView = (v: 'history' | 'booking') => setSearchParams(v === 'history' ? { view: 'history' } : {});
  const [showTicket, setShowTicket] = useState<Booking | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'bookings'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (s) => setBookings(s.docs.map(d => ({ id: d.id, ...d.data() } as Booking))),
      (error) => { try { handleFirestoreError(error, OperationType.LIST, 'bookings'); } catch { /* shown as a toast */ } });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setTripsLoading(true);
    const q = query(collection(db, 'trips'), orderBy('departureTime', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setTrips(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Trip)));
      setTripsLoading(false);
    }, (error) => {
      setTripsLoading(false);
      try { handleFirestoreError(error, OperationType.LIST, 'trips'); } catch { /* shown as a toast */ }
    });
  }, [user]);

  // Keep the open trip in sync with live seat changes from other users.
  useEffect(() => {
    if (!selectedTrip) return;
    const fresh = trips.find(t => t.id === selectedTrip.id);
    if (fresh && fresh !== selectedTrip) {
      setSelectedTrip(fresh);
      setSelectedSeats(seats => seats.filter(s => !fresh.bookedSeats.includes(s)));
    }
  }, [trips]);

  // Deep links (used by the AI assistant): ?from=Lagos&to=Abuja pre-fills the search, ?trip=<tripId> opens a trip
  useEffect(() => {
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const tripId = searchParams.get('trip');
    if (from === null && to === null && !tripId) return;

    if (from !== null || to !== null) {
      setSearchOrigin(from || '');
      setSearchDestination(to || '');
      setSearchDate('');
    }
    if (tripId) {
      const trip = trips.find(t => t.id === tripId);
      if (!trip) return; // wait until trips have loaded
      setSearchOrigin('');
      setSearchDestination('');
      setSearchDate('');
      openTrip(trip);
    }
    setSearchParams({}, { replace: true }); // back to the "Book a Ride" tab
  }, [searchParams, trips]);

  const bookableTrips = useMemo(
    () => trips.filter(t => isUpcoming(t.departureTime) && (!t.status || t.status === 'scheduled')),
    [trips]
  );

  const filteredTrips = bookableTrips.filter(trip => {
    const matchesOrigin = !searchOrigin || trip.origin.toLowerCase().includes(searchOrigin.trim().toLowerCase());
    const matchesDest = !searchDestination || trip.destination.toLowerCase().includes(searchDestination.trim().toLowerCase());
    const matchesDate = !searchDate || isSameDay(new Date(trip.departureTime), new Date(`${searchDate}T00:00`));
    return matchesOrigin && matchesDest && matchesDate;
  });

  const cities = useMemo(() => [...new Set(bookableTrips.flatMap(t => [t.origin, t.destination]))].sort(), [bookableTrips]);
  const popularRoutes = useMemo(() => {
    const seen = new Map<string, { origin: string; destination: string }>();
    bookableTrips.forEach(t => seen.set(`${t.origin}→${t.destination}`, { origin: t.origin, destination: t.destination }));
    return [...seen.values()].slice(0, 5);
  }, [bookableTrips]);

  const activeBookings = bookings.filter(b => b.status !== 'cancelled');
  const upcomingBookings = activeBookings.filter(b => isUpcoming(b.date)).sort((a, b) => a.date.localeCompare(b.date));
  const pastBookings = bookings.filter(b => b.status === 'cancelled' || !isUpcoming(b.date));
  const nextTrip = upcomingBookings[0];
  const totalSpent = activeBookings.reduce((sum, b) => sum + b.price, 0);
  const hasFilters = !!(searchOrigin || searchDestination || searchDate);

  function openTrip(trip: Trip) {
    setSelectedTrip(trip);
    setSelectedSeats([]);
    setBookingStep('seats');
    // On phones the panel sits below the list, so bring it into view.
    if (window.innerWidth < 1024) {
      setTimeout(() => document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }

  const toggleSeat = (seat: string) =>
    setSelectedSeats(prev => prev.includes(seat) ? prev.filter(s => s !== seat) : [...prev, seat].sort((a, b) => seatNum(a) - seatNum(b)));

  const handleBooking = async () => {
    if (!selectedTrip || selectedSeats.length === 0 || !user) return;

    setLoading(true);
    try {
      const tripRef = doc(db, 'trips', selectedTrip.id!);

      // Reserve the seats and create the bookings in one transaction, so two people
      // can never book the same seat: if someone else got there first, it retries/fails.
      await runTransaction(db, async (tx) => {
        const tripSnap = await tx.get(tripRef);
        if (!tripSnap.exists()) throw new Error('This trip no longer exists.');
        const trip = tripSnap.data() as Trip;

        const taken = selectedSeats.filter(s => trip.bookedSeats.includes(s) || !trip.availableSeats.includes(s));
        if (taken.length > 0) {
          throw new Error(`Seat ${taken.join(', ')} was just booked by someone else. Please pick another seat.`);
        }

        tx.update(tripRef, {
          bookedSeats: [...trip.bookedSeats, ...selectedSeats],
          availableSeats: trip.availableSeats.filter(s => !selectedSeats.includes(s))
        });

        for (const seat of selectedSeats) {
          const newBooking: Omit<Booking, 'id'> = {
            userId: user.uid,
            userName: profile?.name || 'Unknown',
            userEmail: user.email || 'Unknown',
            tripId: selectedTrip.id!,
            origin: trip.origin,
            destination: trip.destination,
            date: trip.departureTime,
            seatNumber: seat,
            price: trip.price,
            createdAt: new Date().toISOString(),
            status: 'confirmed'
          };
          tx.set(doc(collection(db, 'bookings')), newBooking);
        }
      });

      // Send confirmation email. The server takes the recipient from the signed-in account.
      try {
        const token = await user.getIdToken();
        await fetch('/api/send-confirmation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            name: profile?.name || 'Traveler',
            origin: selectedTrip.origin,
            destination: selectedTrip.destination,
            date: format(new Date(selectedTrip.departureTime), 'PPP p'),
            seats: selectedSeats
          })
        });
      } catch (err) {
        console.error('Failed to send confirmation email:', err);
      }

      setLastBooked({ seats: selectedSeats, trip: selectedTrip });
      setBookingStep('done');
      toast.success(`Booked! Seat ${selectedSeats.join(', ')} on ${selectedTrip.origin} → ${selectedTrip.destination}.`);
    } catch (error) {
      toast.error(error instanceof Error && !error.message.startsWith('{') ? error.message : 'Booking failed. Please try again.');
      console.error('Booking failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!booking.id || !booking.tripId) return;
    try {
      await cancelBookingAndFreeSeat(booking);
      toast.success(`Booking cancelled. Seat ${booking.seatNumber} has been released.`);
    } catch (error) {
      try { handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`); } catch { /* shown as a toast */ }
    }
  };

  const closePanel = () => { setSelectedTrip(null); setSelectedSeats([]); setBookingStep('seats'); };

  const firstName = profile?.name?.split(' ')[0] || 'Traveller';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">{greeting}, {firstName}</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Where are you heading next?</p>
        </div>
        <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl w-full sm:w-auto">
          {([['booking', 'Book a ride', Search], ['history', 'My trips', Ticket]] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`flex-1 sm:flex-none px-5 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all ${view === v ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
            >
              <Icon className="h-4 w-4" /> {label}
              {v === 'history' && upcomingBookings.length > 0 && (
                <span className="ml-0.5 px-1.5 rounded-full bg-blue-600 text-white text-[10px] leading-4">{upcomingBookings.length}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button onClick={() => nextTrip && setShowTicket(nextTrip)} disabled={!nextTrip} className="text-left disabled:cursor-default">
          <StatCard
            icon={Bus}
            label="Next trip"
            value={nextTrip ? `${nextTrip.origin} → ${nextTrip.destination}` : 'None booked'}
            hint={nextTrip ? `${format(new Date(nextTrip.date), 'EEE d MMM, h:mm a')} · in ${formatDistanceToNowStrict(new Date(nextTrip.date))}` : 'Book a ride below'}
            accent="bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
          />
        </button>
        <StatCard icon={Ticket} label="Upcoming bookings" value={upcomingBookings.length} hint={`${activeBookings.length} trips booked in total`} accent="bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400" />
        <StatCard icon={Wallet} label="Total spent" value={formatNaira(totalSpent)} hint="Across all active bookings" accent="bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" />
      </div>

      <AnimatePresence mode="wait">
        {view === 'booking' ? (
          <motion.div key="booking" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-6">
            {/* Search */}
            <div className={`${card} p-5 sm:p-6`}>
              <form onSubmit={e => e.preventDefault()} className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_200px_auto] gap-3 items-center">
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input list="tb-cities" placeholder="From (e.g. Lagos)" value={searchOrigin} onChange={e => setSearchOrigin(e.target.value)} className={inputCls} aria-label="Origin city" />
                </div>
                <button
                  type="button"
                  onClick={() => { setSearchOrigin(searchDestination); setSearchDestination(searchOrigin); }}
                  className="mx-auto h-9 w-9 rounded-full border border-neutral-200 dark:border-neutral-800 flex items-center justify-center text-neutral-500 hover:text-blue-600 hover:border-blue-500 md:rotate-90"
                  aria-label="Swap origin and destination"
                >
                  <ArrowUpDown className="h-4 w-4" />
                </button>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-500" />
                  <input list="tb-cities" placeholder="To (e.g. Abuja)" value={searchDestination} onChange={e => setSearchDestination(e.target.value)} className={inputCls} aria-label="Destination city" />
                </div>
                <div className="relative">
                  <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input type="date" value={searchDate} min={format(new Date(), 'yyyy-MM-dd')} onChange={e => setSearchDate(e.target.value)} className={`${inputCls} dark:[color-scheme:dark]`} aria-label="Travel date" />
                </div>
                <button
                  type="button"
                  disabled={!hasFilters}
                  onClick={() => { setSearchOrigin(''); setSearchDestination(''); setSearchDate(''); }}
                  className="px-4 py-3 rounded-xl text-sm font-semibold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 disabled:opacity-40"
                >
                  Clear
                </button>
                <datalist id="tb-cities">{cities.map(c => <option key={c} value={c} />)}</datalist>
              </form>
              {popularRoutes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="text-xs text-neutral-400 flex items-center gap-1"><Route className="h-3.5 w-3.5" /> Quick picks:</span>
                  {popularRoutes.map(r => (
                    <button
                      key={`${r.origin}-${r.destination}`}
                      onClick={() => { setSearchOrigin(r.origin); setSearchDestination(r.destination); }}
                      className="px-3 py-1 rounded-full text-xs font-medium border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-blue-500 hover:text-blue-600"
                    >
                      {r.origin} → {r.destination}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Trip list */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-bold text-neutral-900 dark:text-white">
                    {hasFilters ? 'Matching trips' : 'Upcoming trips'}
                  </h2>
                  <span className="text-sm text-neutral-500">{filteredTrips.length} found</span>
                </div>

                {tripsLoading && [0, 1, 2].map(i => (
                  <div key={i} className={`${card} p-5 animate-pulse`}>
                    <div className="h-4 w-1/3 bg-neutral-200 dark:bg-neutral-800 rounded mb-3" />
                    <div className="h-6 w-2/3 bg-neutral-200 dark:bg-neutral-800 rounded mb-3" />
                    <div className="h-3 w-1/2 bg-neutral-200 dark:bg-neutral-800 rounded" />
                  </div>
                ))}

                {!tripsLoading && filteredTrips.length === 0 && (
                  <div className={`${card} border-dashed p-10 text-center`}>
                    <Bus className="h-10 w-10 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
                    <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                      {bookableTrips.length === 0 ? 'No trips scheduled yet' : 'No trips match your search'}
                    </p>
                    <p className="text-sm text-neutral-500 mt-1">
                      {bookableTrips.length === 0 ? 'New departures will appear here as soon as they are added.' : 'Try another date or city, or ask the assistant for help.'}
                    </p>
                    {hasFilters && (
                      <button onClick={() => { setSearchOrigin(''); setSearchDestination(''); setSearchDate(''); }} className="mt-4 text-sm font-semibold text-blue-600">Show all trips</button>
                    )}
                  </div>
                )}

                {!tripsLoading && filteredTrips.map(trip => {
                  const total = trip.availableSeats.length + trip.bookedSeats.length;
                  const left = trip.availableSeats.length;
                  const fullPct = total ? Math.round((trip.bookedSeats.length / total) * 100) : 100;
                  const isOpen = selectedTrip?.id === trip.id;
                  const soldOut = left === 0;
                  const dep = new Date(trip.departureTime);
                  return (
                    <button
                      key={trip.id}
                      disabled={soldOut}
                      onClick={() => openTrip(trip)}
                      className={`w-full text-left ${card} p-5 transition-all disabled:opacity-60 disabled:cursor-not-allowed ${isOpen ? 'ring-2 ring-blue-600 border-transparent shadow-lg' : 'hover:border-blue-400 hover:shadow-md'}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 mb-2">
                            <Bus className="h-3.5 w-3.5" /> {trip.vehicleName}
                          </div>
                          <div className="flex items-center gap-3">
                            <div>
                              <div className="text-lg font-bold text-neutral-900 dark:text-white leading-tight">{trip.origin}</div>
                              <div className="text-xs text-neutral-500">{format(dep, 'h:mm a')}</div>
                            </div>
                            <div className="flex items-center gap-1 text-neutral-300 dark:text-neutral-700 px-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                              <span className="w-8 sm:w-14 border-t-2 border-dashed border-current" />
                              <ArrowRight className="h-4 w-4" />
                            </div>
                            <div className="text-lg font-bold text-neutral-900 dark:text-white leading-tight">{trip.destination}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xl font-extrabold text-neutral-900 dark:text-white">{formatNaira(trip.price)}</div>
                          <div className="text-xs text-neutral-500">per seat</div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-4 mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-900">
                        <div className="flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-400">
                          <CalendarIcon className="h-4 w-4" /> {format(dep, 'EEE, d MMM')}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden hidden sm:block">
                            <div className={`h-full ${fullPct > 80 ? 'bg-red-500' : fullPct > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${fullPct}%` }} />
                          </div>
                          <span className={`text-xs font-semibold ${soldOut ? 'text-red-600' : left <= 5 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {soldOut ? 'Sold out' : `${left} seat${left === 1 ? '' : 's'} left`}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Booking panel */}
              <div id="booking-panel" className="lg:col-span-5 lg:sticky lg:top-24 scroll-mt-20">
                <AnimatePresence mode="wait">
                  {selectedTrip ? (
                    <motion.div key={selectedTrip.id + bookingStep} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`${card} p-6 shadow-xl`}>
                      {/* Stepper */}
                      <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          {(['seats', 'payment', 'done'] as const).map((s, i) => {
                            const order = ['seats', 'payment', 'done'].indexOf(bookingStep);
                            return (
                              <React.Fragment key={s}>
                                {i > 0 && <span className="w-4 h-px bg-neutral-300 dark:bg-neutral-700" />}
                                <span className={`flex items-center gap-1.5 ${i <= order ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400'}`}>
                                  <span className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] ${i < order ? 'bg-blue-600 text-white' : i === order ? 'border-2 border-blue-600' : 'border-2 border-neutral-300 dark:border-neutral-700'}`}>
                                    {i < order ? '✓' : i + 1}
                                  </span>
                                  {['Seats', 'Pay', 'Done'][i]}
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>
                        <button onClick={closePanel} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900" aria-label="Close"><X className="h-4 w-4" /></button>
                      </div>

                      <div className="mb-5 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 text-sm">
                        <div className="font-bold text-neutral-900 dark:text-white">{selectedTrip.origin} → {selectedTrip.destination}</div>
                        <div className="text-neutral-500 text-xs mt-0.5">{format(new Date(selectedTrip.departureTime), 'EEE d MMM yyyy · h:mm a')} · {selectedTrip.vehicleName}</div>
                      </div>

                      {bookingStep === 'seats' && (
                        <>
                          <SeatMap trip={selectedTrip} selected={selectedSeats} onToggle={toggleSeat} />
                          <div className="mt-6 pt-5 border-t border-neutral-100 dark:border-neutral-900 space-y-3">
                            <div className="flex justify-between text-sm">
                              <span className="text-neutral-500">Seats</span>
                              <span className="font-semibold text-neutral-900 dark:text-white">{selectedSeats.length ? selectedSeats.join(', ') : 'Tap a seat'}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-neutral-500">Total</span>
                              <span className="text-lg font-extrabold text-neutral-900 dark:text-white">{formatNaira(selectedTrip.price * selectedSeats.length)}</span>
                            </div>
                            <button
                              disabled={selectedSeats.length === 0}
                              onClick={() => setBookingStep('payment')}
                              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                            >
                              Continue to payment <ArrowRight className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      )}

                      {bookingStep === 'payment' && (
                        <div className="space-y-5">
                          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-900 text-sm">
                            <div className="flex justify-between p-3"><span className="text-neutral-500">{selectedSeats.length} × {formatNaira(selectedTrip.price)}</span><span>{formatNaira(selectedTrip.price * selectedSeats.length)}</span></div>
                            <div className="flex justify-between p-3"><span className="text-neutral-500">Seats</span><span className="font-medium">{selectedSeats.join(', ')}</span></div>
                            <div className="flex justify-between p-3 font-bold text-base"><span>Total</span><span>{formatNaira(selectedTrip.price * selectedSeats.length)}</span></div>
                          </div>

                          <div>
                            <div className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-2">Payment method</div>
                            <div className="grid grid-cols-3 gap-2">
                              {PAY_METHODS.map(m => (
                                <button
                                  key={m.id}
                                  onClick={() => setPayMethod(m.id)}
                                  className={`p-3 rounded-xl border-2 text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${payMethod === m.id ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300' : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'}`}
                                >
                                  <m.icon className="h-5 w-5" /> {m.label}
                                </button>
                              ))}
                            </div>
                            <p className="text-xs text-neutral-500 mt-2 flex items-start gap-1.5">
                              <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
                              Demo mode: no real money is charged. A live version would connect a gateway such as Paystack here.
                            </p>
                          </div>

                          <div className="flex gap-2">
                            <button onClick={() => setBookingStep('seats')} className="px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-semibold flex items-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-900">
                              <ArrowLeft className="h-4 w-4" /> Back
                            </button>
                            <button
                              disabled={loading}
                              onClick={handleBooking}
                              className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 transition-all disabled:opacity-60"
                            >
                              {loading ? 'Confirming…' : `Pay ${formatNaira(selectedTrip.price * selectedSeats.length)}`}
                            </button>
                          </div>
                        </div>
                      )}

                      {bookingStep === 'done' && lastBooked && (
                        <div className="text-center py-2">
                          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} className="mx-auto h-14 w-14 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center mb-3">
                            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                          </motion.div>
                          <h3 className="text-lg font-bold text-neutral-900 dark:text-white">You're booked!</h3>
                          <p className="text-sm text-neutral-500 mt-1">
                            Seat {lastBooked.seats.join(', ')} · {lastBooked.trip.origin} → {lastBooked.trip.destination}.
                            A confirmation has been sent to your email.
                          </p>
                          <div className="flex gap-2 mt-5">
                            <button onClick={() => { closePanel(); setView('history'); }} className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 flex items-center justify-center gap-2">
                              <Ticket className="h-4 w-4" /> View my tickets
                            </button>
                            <button onClick={closePanel} className="px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-900">
                              Book another
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`${card} border-dashed p-10 text-center hidden lg:block`}>
                      <Armchair className="h-10 w-10 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
                      <p className="font-semibold text-neutral-700 dark:text-neutral-300">Pick a trip to choose your seat</p>
                      <p className="text-sm text-neutral-500 mt-1">You'll see the live seat map here.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="history" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="max-w-3xl mx-auto space-y-8">
            <section className="space-y-3">
              <h2 className="font-bold text-neutral-900 dark:text-white px-1">Upcoming <span className="text-neutral-400 font-medium">({upcomingBookings.length})</span></h2>
              {upcomingBookings.length === 0 ? (
                <div className={`${card} border-dashed p-10 text-center`}>
                  <Ticket className="h-10 w-10 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
                  <p className="font-semibold text-neutral-700 dark:text-neutral-300">No upcoming trips</p>
                  <button onClick={() => setView('booking')} className="mt-3 text-sm font-semibold text-blue-600">Book a ride →</button>
                </div>
              ) : (
                upcomingBookings.map(b => <BookingCard key={b.id} booking={b} onViewTicket={setShowTicket} onCancel={handleCancelBooking} />)
              )}
            </section>
            {pastBookings.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-bold text-neutral-900 dark:text-white px-1">Past & cancelled <span className="text-neutral-400 font-medium">({pastBookings.length})</span></h2>
                {pastBookings.map(b => <BookingCard key={b.id} booking={b} onViewTicket={setShowTicket} onCancel={handleCancelBooking} />)}
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTicket && <DigitalTicket booking={showTicket} onClose={() => setShowTicket(null)} />}
      </AnimatePresence>
    </div>
  );
}
