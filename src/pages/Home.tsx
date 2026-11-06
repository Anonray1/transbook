import React, { useState, useEffect } from 'react';
import { collection, addDoc, query, where, onSnapshot, orderBy, doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../AuthContext';
import { Booking, Trip } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, Calendar as CalendarIcon, Send, CheckCircle2, ClipboardList, 
  Clock, ChevronDown, ChevronUp, Mail, Bus, Search, ArrowRight, User, Tag, Zap, X,
  Trash2, AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';

function BookingItem({ booking, onViewTicket, onCancel }: { 
  booking: Booking, 
  onViewTicket: (b: Booking) => void, 
  onCancel: (b: Booking) => void,
  key?: string 
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  return (
    <motion.div
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`p-4 rounded-xl border transition-all cursor-pointer group ${
        isExpanded 
          ? 'border-blue-200 dark:border-blue-800 bg-blue-50/5 dark:bg-blue-900/5 shadow-lg shadow-blue-100/20' 
          : 'border-neutral-100 dark:border-neutral-800 hover:border-blue-100 dark:hover:border-blue-900 hover:bg-blue-50/10 dark:hover:bg-blue-900/5'
      }`}
      onClick={() => setIsExpanded(!isExpanded)}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-neutral-900 dark:text-neutral-100 font-semibold mb-1">
            <span>{booking.origin}</span>
            <span className="text-neutral-300 dark:text-neutral-700">→</span>
            <span>{booking.destination}</span>
          </div>
          <div className="flex items-center gap-4 text-sm text-neutral-500 dark:text-neutral-400">
            <span className="flex items-center gap-1">
              <CalendarIcon className="h-3.5 w-3.5" />
              {format(new Date(booking.date), 'PPP')}
            </span>
            <span className="flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400">
              Seat {booking.seatNumber}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            booking.status === 'confirmed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
            booking.status === 'cancelled' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
            'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
          }`}>
            {booking.status}
          </span>
          {isExpanded ? <ChevronUp className="h-4 w-4 text-neutral-400" /> : <ChevronDown className="h-4 w-4 text-neutral-400 group-hover:text-blue-500" />}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <Clock className="h-3.5 w-3.5 text-neutral-400" />
                  <span>Booked on: </span>
                  <span className="font-medium text-neutral-700 dark:text-neutral-300">{format(new Date(booking.createdAt), 'PPp')}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <Tag className="h-3.5 w-3.5 text-neutral-400" />
                  <span>Price paid: </span>
                  <span className="font-bold text-green-600 dark:text-green-500">${booking.price}</span>
                </div>
              </div>

              {booking.status === 'confirmed' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      Live Tracking
                    </span>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          if (isCancelling) {
                            onCancel(booking);
                          } else {
                            setIsCancelling(true);
                          }
                        }} 
                        className={`px-3 py-1 border transition-all flex items-center gap-2 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                          isCancelling 
                            ? 'bg-red-600 border-red-600 text-white hover:bg-red-700' 
                            : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10'
                        }`}
                      >
                        {isCancelling ? <AlertTriangle className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
                        {isCancelling ? 'Confirm Cancel' : 'Cancel Trip'}
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); onViewTicket(booking); }} 
                        className="px-3 py-1 bg-neutral-900 border border-neutral-800 text-white rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all flex items-center gap-2"
                      >
                        <Zap className="h-3 w-3" />
                        Digital Ticket
                      </button>
                    </div>
                  </div>
                  {isCancelling && (
                    <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-[10px] text-red-500 font-bold uppercase text-center mt-2">
                      Warning: Cancellation is permanent and releases your seat.
                    </motion.p>
                  )}
                  <div className="h-32 bg-neutral-100 dark:bg-neutral-900 rounded-2xl relative overflow-hidden group/map">
                    <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
                    <div className="absolute left-8 top-1/2 -translate-y-1/2 h-1 bg-blue-600 rounded-full w-2/3 transition-all duration-1000" />
                    <motion.div 
                      animate={{ x: [0, 10, 0] }}
                      transition={{ duration: 4, repeat: Infinity }}
                      className="absolute left-[66%] top-1/2 -translate-y-1/2 -translate-x-1/2 z-10"
                    >
                      <div className="p-1.5 bg-blue-600 text-white rounded-lg shadow-lg">
                        <Bus className="h-3 w-3" />
                      </div>
                    </motion.div>
                    <div className="absolute left-8 top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 bg-white dark:bg-neutral-800 border-2 border-neutral-300 dark:border-neutral-600 rounded-full" />
                    <div className="absolute right-8 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 bg-white dark:bg-neutral-800 border-2 border-blue-600 rounded-full shadow-lg shadow-blue-200" />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SeatSelector({ trip, onSelect }: { trip: Trip, onSelect: (seats: string[]) => void }) {
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);

  const allSeats = [...trip.availableSeats, ...trip.bookedSeats].sort((a, b) => {
    const numA = parseInt(a.substring(1));
    const numB = parseInt(b.substring(1));
    return numA - numB;
  });

  const toggleSeat = (seat: string) => {
    const newSeats = selectedSeats.includes(seat)
      ? selectedSeats.filter(s => s !== seat)
      : [...selectedSeats, seat];
    setSelectedSeats(newSeats);
    onSelect(newSeats);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-3 max-w-[300px] mx-auto p-6 bg-neutral-50 dark:bg-neutral-900/50 rounded-3xl border border-neutral-200 dark:border-neutral-800">
        {/* Driver Seat Area */}
        <div className="col-span-4 flex justify-end mb-4 border-b dark:border-neutral-800 pb-4">
           <div className="w-10 h-10 rounded-lg bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center">
             <User className="h-5 w-5 text-neutral-400" />
           </div>
        </div>

        {allSeats.map(seat => {
          const isBooked = trip.bookedSeats.includes(seat);
          const isSelected = selectedSeats.includes(seat);

          return (
            <button
              key={seat}
              disabled={isBooked}
              onClick={() => toggleSeat(seat)}
              className={`h-10 w-10 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center border-2 ${
                isBooked ? 'bg-neutral-100 dark:bg-neutral-900 border-transparent text-neutral-300 cursor-not-allowed' :
                isSelected ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200 scale-110' :
                'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-blue-300'
              }`}
            >
              {seat}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-6 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-white dark:bg-neutral-800 border-2 border-neutral-200 dark:border-neutral-700" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-neutral-100 dark:bg-neutral-900" />
          <span>Booked</span>
        </div>
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-500">
          <div className="w-3 h-3 rounded-full bg-blue-600" />
          <span>Selected</span>
        </div>
      </div>
    </div>
  );
}

function DigitalTicket({ booking, onClose }: { booking: Booking, onClose: () => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-neutral-950/80 backdrop-blur-sm"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-sm bg-white dark:bg-neutral-950 rounded-[2.5rem] overflow-hidden shadow-2xl relative"
      >
        <button onClick={onClose} className="absolute top-6 right-6 p-2 bg-neutral-100 dark:bg-neutral-900 rounded-full text-neutral-500 hover:text-black dark:hover:text-white transition-colors">
          <X className="h-4 w-4" />
        </button>

        {/* Ticket Top */}
        <div className="bg-blue-600 p-8 text-white relative">
          <div className="flex justify-between items-start mb-8">
            <div>
              <div className="text-[10px] font-bold opacity-60 uppercase tracking-widest mb-1">Boarding Pass</div>
              <h2 className="text-2xl font-black tracking-tighter">TransBook</h2>
            </div>
            <Bus className="h-8 w-8 opacity-20" />
          </div>
          
          <div className="flex justify-between items-center gap-4">
            <div className="flex-1">
              <div className="text-[10px] font-bold opacity-60 uppercase mb-1">Origin</div>
              <div className="text-xl font-black">{booking.origin}</div>
            </div>
            <ArrowRight className="h-5 w-5 opacity-40 shrink-0" />
            <div className="flex-1 text-right">
              <div className="text-[10px] font-bold opacity-60 uppercase mb-1">Destination</div>
              <div className="text-xl font-black">{booking.destination}</div>
            </div>
          </div>
        </div>

        {/* Ticket Tear Detail */}
        <div className="flex items-center justify-between px-0 py-0 overflow-hidden">
          <div className="w-8 h-8 rounded-full bg-neutral-950/80 -ml-4 shadow-inner" />
          <div className="flex-1 border-b-4 border-dashed border-neutral-100 dark:border-neutral-900 mx-2" />
          <div className="w-8 h-8 rounded-full bg-neutral-950/80 -mr-4 shadow-inner" />
        </div>

        {/* Ticket Bottom */}
        <div className="p-8 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Passanger</div>
              <div className="font-bold text-neutral-900 dark:text-neutral-100">{booking.userName}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Seat</div>
              <div className="font-bold text-blue-600 dark:text-blue-400">{booking.seatNumber}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Date</div>
              <div className="font-bold text-neutral-900 dark:text-neutral-100">{format(new Date(booking.date), 'MMM d, yyyy')}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Gate</div>
              <div className="font-bold text-neutral-900 dark:text-neutral-100">G-12</div>
            </div>
          </div>

          <div className="pt-6 border-t dark:border-neutral-900 flex flex-col items-center">
             {/* Mock QR Code */}
             <div className="p-3 bg-neutral-50 dark:bg-neutral-900 rounded-2xl mb-4">
                <div className="grid grid-cols-6 gap-0.5 w-32 h-32">
                   {Array.from({ length: 36 }).map((_, i) => (
                     <div key={i} className={`rounded-[1px] ${Math.random() > 0.4 ? 'bg-black dark:bg-white' : 'bg-transparent'}`} />
                   ))}
                </div>
             </div>
             <div className="text-[10px] font-bold text-neutral-400 uppercase">TI-2024-BOOKING-{booking.id?.substring(0, 5)}</div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Home() {
  const { user, profile } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [searchOrigin, setSearchOrigin] = useState('');
  const [searchDestination, setSearchDestination] = useState('');
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [view, setView] = useState<'history' | 'booking'>('booking');
  const [showTicket, setShowTicket] = useState<Booking | null>(null);

  const travelerStats = {
    level: Math.floor(bookings.length / 3) + 1,
    xp: (bookings.length % 3) * 33.3,
    trips: bookings.length,
    status: bookings.length > 5 ? 'Elite' : bookings.length > 2 ? 'Explorer' : 'Novice'
  };

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'bookings'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (s) => setBookings(s.docs.map(d => ({ id: d.id, ...d.data() } as Booking))));
  }, [user]);

  // Load trips by default on mount or search
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const tripsRef = collection(db, 'trips');
    const q = query(tripsRef, orderBy('departureTime', 'asc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allTrips = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Trip));
      setTrips(allTrips);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'trips');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const [bookingStep, setBookingStep] = useState<'selection' | 'payment'>('selection');

  const filteredTrips = trips.filter(trip => {
    if (!searchOrigin && !searchDestination) return true;
    const matchesOrigin = !searchOrigin || trip.origin.toLowerCase().includes(searchOrigin.toLowerCase());
    const matchesDest = !searchDestination || trip.destination.toLowerCase().includes(searchDestination.toLowerCase());
    return matchesOrigin && matchesDest;
  });

  const searchTrips = (e: React.FormEvent) => {
    e.preventDefault();
    // Filtering is handled by the derived filteredTrips state
  };

  const handleBooking = async () => {
    if (!selectedTrip || selectedSeats.length === 0 || !user) return;

    setLoading(true);
    try {
      // Create a booking for each selected seat
      const bookingPromises = selectedSeats.map(seat => {
        const newBooking: Omit<Booking, 'id'> = {
          userId: user.uid,
          userName: profile?.name || 'Unknown',
          userEmail: user.email || 'Unknown',
          tripId: selectedTrip.id!,
          origin: selectedTrip.origin,
          destination: selectedTrip.destination,
          date: selectedTrip.departureTime,
          seatNumber: seat,
          price: selectedTrip.price,
          createdAt: new Date().toISOString(),
          status: 'confirmed'
        };
        return addDoc(collection(db, 'bookings'), newBooking);
      });

      const bookingResults = await Promise.all(bookingPromises);
      
      // Send confirmation email
      try {
        await fetch('/api/send-confirmation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: user.email,
            name: profile?.name || 'Traveler',
            origin: selectedTrip.origin,
            destination: selectedTrip.destination,
            date: format(new Date(selectedTrip.departureTime), 'PPP')
          })
        });
      } catch (err) {
        console.error('Failed to send confirmation email:', err);
      }
      
      const tripRef = doc(db, 'trips', selectedTrip.id!);
      await updateDoc(tripRef, {
        bookedSeats: arrayUnion(...selectedSeats),
        availableSeats: selectedTrip.availableSeats.filter(s => !selectedSeats.includes(s))
      });

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setBookingStep('selection');
        setSelectedTrip(null);
        setSelectedSeats([]);
        setTrips([]);
        setView('history');
      }, 3000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!booking.id || !booking.tripId) return;

    try {
      // 1. Update Booking status
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'cancelled'
      });

      // 2. Return seat to trip available seats
      const tripRef = doc(db, 'trips', booking.tripId);
      await updateDoc(tripRef, {
        bookedSeats: arrayRemove(booking.seatNumber),
        availableSeats: arrayUnion(booking.seatNumber)
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      {/* Traveler Profile Header */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
        <div className="md:col-span-8">
           <h1 className="text-4xl font-black text-neutral-900 dark:text-neutral-100 tracking-tighter">
             Good day, {profile?.name?.split(' ')[0] || 'Traveler'}
           </h1>
           <p className="text-neutral-500 dark:text-neutral-400 mt-1">Ready for your next destination?</p>
        </div>
        <div className="md:col-span-4">
           <div className="bg-white dark:bg-neutral-950 p-4 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-black">
                    {travelerStats.level}
                 </div>
                 <div>
                    <div className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Level {travelerStats.level}</div>
                    <div className="font-bold text-neutral-900 dark:text-neutral-100">{travelerStats.status}</div>
                 </div>
              </div>
              <div className="text-right">
                 <div className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">{travelerStats.trips} Trips</div>
                 <div className="w-24 h-1.5 bg-neutral-100 dark:bg-neutral-900 rounded-full overflow-hidden">
                    <motion.div 
                       initial={{ width: 0 }}
                       animate={{ width: `${travelerStats.xp}%` }}
                       className="h-full bg-blue-600"
                    />
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Search Section */}
      <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-2xl w-fit mx-auto shadow-inner">
        <button onClick={() => setView('booking')} className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${view === 'booking' ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 hover:text-neutral-800'}`}>Book a Ride</button>
        <button onClick={() => setView('history')} className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${view === 'history' ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 hover:text-neutral-800'}`}>My Trips</button>
      </div>

      <AnimatePresence mode="wait">
        {view === 'booking' ? (
          <motion.div key="booking" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-8">
            <div className="bg-white dark:bg-neutral-950 p-8 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <Bus className="h-32 w-32" />
              </div>
              <div className="mb-8">
                <h2 className="text-3xl font-black text-neutral-900 dark:text-neutral-100 tracking-tighter">Find Your Route</h2>
                <p className="text-neutral-500 dark:text-neutral-400 mt-2">Browse available inter-city bus and ride options.</p>
              </div>

              <form onSubmit={searchTrips} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
                  <input placeholder="Origin City" value={searchOrigin} onChange={e => setSearchOrigin(e.target.value)} required className="w-full pl-12 pr-4 py-4 bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white" />
                </div>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
                  <input placeholder="Destination" value={searchDestination} onChange={e => setSearchDestination(e.target.value)} required className="w-full pl-12 pr-4 py-4 bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white" />
                </div>
                <button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-200 active:scale-95 transition-all">
                  <Search className="h-5 w-5" />
                  Search Trips
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <h3 className="text-xs font-black text-neutral-400 uppercase tracking-[0.2em] px-2 flex items-center gap-2">
                  <Bus className="h-4 w-4" /> Available Trips
                </h3>
                {filteredTrips.length === 0 && !loading && (
                   <div className="bg-neutral-50 dark:bg-neutral-900/50 rounded-3xl border border-dashed dark:border-neutral-800 p-12 text-center">
                     <p className="text-neutral-400">
                       {trips.length === 0 
                         ? "No trips have been scheduled yet. Check back later!" 
                         : "No trips found matching your locations."}
                     </p>
                   </div>
                )}
                <div className="grid grid-cols-1 gap-4">
                  {filteredTrips.map(trip => (
                    <button
                      key={trip.id}
                      onClick={() => setSelectedTrip(trip)}
                      className={`text-left p-6 rounded-3xl border-2 transition-all ${selectedTrip?.id === trip.id ? 'border-blue-600 bg-white dark:bg-neutral-950 shadow-xl' : 'border-transparent bg-neutral-50 dark:bg-neutral-900 hover:bg-white dark:hover:bg-neutral-800 shadow-sm'}`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                          {trip.vehicleName}
                        </div>
                        <div className="text-xl font-black text-neutral-900 dark:text-neutral-100">${trip.price}</div>
                      </div>
                      <div className="flex items-center justify-between gap-4 mb-6">
                         <div className="flex items-center gap-3">
                           <div className="font-bold text-neutral-900 dark:text-neutral-100">{trip.origin}</div>
                           <ArrowRight className="h-4 w-4 text-neutral-300" />
                           <div className="font-bold text-neutral-900 dark:text-neutral-100">{trip.destination}</div>
                         </div>
                         <div className="text-right">
                           <div className="text-[10px] font-bold text-neutral-400 uppercase">Departure</div>
                           <div className="text-sm font-bold text-neutral-800 dark:text-neutral-200">{format(new Date(trip.departureTime), 'HH:mm')}</div>
                         </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-bold text-neutral-400 border-t dark:border-neutral-800 pt-4 mt-auto uppercase tracking-tighter">
                         <div className="flex items-center gap-3">
                           <span>{trip.availableSeats.length} Seats Left</span>
                           <span>•</span>
                           <span>Express Route</span>
                         </div>
                         <div className="text-blue-600 dark:text-blue-500">Select Trip</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="sticky top-24">
                  <AnimatePresence mode="wait">
                    {selectedTrip ? (
                      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-neutral-950 p-8 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-6">
                        {bookingStep === 'selection' ? (
                          <>
                            <h3 className="text-xl font-black text-neutral-900 dark:text-neutral-100">Select Your Seats</h3>
                            <SeatSelector trip={selectedTrip} onSelect={setSelectedSeats} />
                            
                            <div className="pt-6 border-t dark:border-neutral-900 space-y-4">
                               <div className="flex justify-between items-center text-sm">
                                 <span className="text-neutral-500 font-medium">Selected Seats:</span>
                                 <span className="font-black text-blue-600 dark:text-blue-400">
                                   {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
                                 </span>
                               </div>
                               <div className="flex justify-between items-center text-sm">
                                 <span className="text-neutral-500 font-medium">Total Price:</span>
                                 <span className="font-black text-neutral-900 dark:text-neutral-100">
                                   ${selectedTrip.price * selectedSeats.length}
                                 </span>
                               </div>
                               <button
                                 disabled={selectedSeats.length === 0 || loading}
                                 onClick={() => setBookingStep('payment')}
                                 className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-blue-700 shadow-xl shadow-blue-200 dark:shadow-none transition-all disabled:opacity-20 disabled:grayscale active:scale-95 flex items-center justify-center gap-2"
                               >
                                  Proceed to Payment
                                  <ArrowRight className="h-4 w-4" />
                               </button>
                            </div>
                          </>
                        ) : (
                          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                             <div className="flex items-center gap-4 mb-2">
                               <button onClick={() => setBookingStep('selection')} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-900 rounded-full transition-colors">
                                 <ArrowRight className="h-4 w-4 rotate-180" />
                               </button>
                               <h3 className="text-xl font-black text-neutral-900 dark:text-neutral-100">Secure Checkout</h3>
                             </div>

                             <div className="p-6 bg-blue-600 rounded-2xl text-white shadow-xl relative overflow-hidden">
                               <div className="absolute -right-4 -bottom-4 opacity-10">
                                 <Zap className="h-24 w-24" />
                               </div>
                               <div className="text-[10px] uppercase font-black opacity-60 mb-8 tracking-widest">Digital Ticket Payment</div>
                               <div className="text-3xl font-black mb-1">${selectedTrip.price * selectedSeats.length}.00</div>
                               <div className="text-xs opacity-80 uppercase tracking-tighter">
                                 {selectedSeats.length} Seats ({selectedSeats.join(', ')}) • {selectedTrip.origin} Bound
                               </div>
                             </div>

                             <div className="space-y-3">
                               <label className="block text-[10px] font-black text-neutral-400 uppercase tracking-widest">Payment Method (Demo Mode)</label>
                               <div className="p-4 border-2 border-blue-600 bg-blue-50/50 dark:bg-blue-900/10 rounded-2xl flex items-center justify-between">
                                 <div className="flex items-center gap-3">
                                    <div className="w-10 h-6 bg-neutral-900 rounded flex items-center justify-center">
                                      <span className="text-[8px] font-black text-white italic">VISA</span>
                                    </div>
                                    <span className="text-sm font-bold text-neutral-700 dark:text-neutral-300">•••• 4242</span>
                                 </div>
                                 <div className="w-4 h-4 rounded-full border-4 border-blue-600 bg-white" />
                               </div>
                             </div>

                             <button
                               disabled={loading}
                               onClick={handleBooking}
                               className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-blue-700 shadow-xl shadow-blue-200 dark:shadow-none transition-all active:scale-95 flex items-center justify-center gap-2"
                             >
                                {loading ? 'Processing...' : 'Pay & Confirm Booking'}
                             </button>

                             {success && (
                               <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-2xl flex items-center gap-3 border border-green-100 dark:border-green-900/50">
                                  <CheckCircle2 className="h-5 w-5" />
                                  <span className="text-xs font-bold uppercase tracking-wider">Payment Received!</span>
                               </motion.div>
                             )}
                          </motion.div>
                        )}
                      </motion.div>
                    ) : (
                      <div className="p-12 text-center bg-neutral-50 dark:bg-neutral-900/30 rounded-3xl border border-dashed border-neutral-200 dark:border-neutral-800 opacity-60">
                        <User className="h-12 w-12 text-neutral-300 mx-auto mb-4" />
                        <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Select a trip to view available seats</p>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="history" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="max-w-3xl mx-auto space-y-6">
             <div className="flex items-center justify-between px-4">
                <h2 className="text-2xl font-black text-neutral-900 dark:text-neutral-100 tracking-tighter">Your Trip History</h2>
                <span className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em]">{bookings.length} Bookings</span>
             </div>
             <div className="space-y-4">
               {bookings.length === 0 ? (
                 <div className="p-12 text-center bg-white dark:bg-neutral-950 rounded-3xl border dark:border-neutral-800">
                    <p className="text-neutral-400">You haven't made any bookings yet.</p>
                 </div>
               ) : (
                 bookings.map(booking => (
                   <BookingItem 
                     key={booking.id} 
                     booking={booking} 
                     onViewTicket={setShowTicket} 
                     onCancel={handleCancelBooking}
                   />
                 ))
               )}
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTicket && <DigitalTicket booking={showTicket} onClose={() => setShowTicket(null)} />}
      </AnimatePresence>
    </div>
  );
}
