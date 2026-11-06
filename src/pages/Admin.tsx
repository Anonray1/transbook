import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, orderBy, query, doc, deleteDoc, addDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { setBookingStatus, deleteBookingAndFreeSeat } from '../bookingService';
import { formatNaira } from '../currency';
import { toast } from '../components/Toaster';
import { Booking, Vehicle, Trip } from '../types';
import { motion } from 'motion/react';
import {
  Check, X, Trash2, Bus, Plus, Clock, Search, LayoutDashboard, Ticket, Truck, Route,
  Wallet, Gauge, TrendingUp, ArrowRight, Calendar
} from 'lucide-react';
import { format, subDays, isSameDay } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

type AdminTab = 'overview' | 'bookings' | 'trips' | 'vehicles';

const card = 'bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-2xl';
const field = 'w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:text-white';
const label = 'block text-xs font-semibold text-neutral-500 mb-1.5';
const COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2'];

// Firestore helpers throw after showing a toast; swallow here so the UI keeps working.
const report = (err: unknown, op: OperationType, path: string) => { try { handleFirestoreError(err, op, path); } catch { /* toast already shown */ } };

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    scheduled: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    pending: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    maintenance: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    cancelled: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    inactive: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
    departed: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
  };
  return <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize whitespace-nowrap ${styles[status] || styles.inactive}`}>{status}</span>;
}

function Kpi({ icon: Icon, label: text, value, hint, accent }: { icon: typeof Bus; label: string; value: React.ReactNode; hint: string; accent: string }) {
  return (
    <div className={`${card} p-5`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">{text}</span>
        <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${accent}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="text-2xl font-extrabold text-neutral-900 dark:text-white">{value}</div>
      <div className="text-xs text-neutral-400 mt-1">{hint}</div>
    </div>
  );
}

function Empty({ icon: Icon, title, hint }: { icon: typeof Bus; title: string; hint: string }) {
  return (
    <div className={`${card} border-dashed p-10 text-center`}>
      <Icon className="h-10 w-10 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
      <p className="font-semibold text-neutral-700 dark:text-neutral-300">{title}</p>
      <p className="text-sm text-neutral-500 mt-1">{hint}</p>
    </div>
  );
}

/* ----------------------------------------------------------------- Overview */

function Overview({ bookings, trips, vehicles, goTo }: { bookings: Booking[]; trips: Trip[]; vehicles: Vehicle[]; goTo: (t: AdminTab) => void }) {
  const active = bookings.filter(b => b.status !== 'cancelled');
  const revenue = active.reduce((s, b) => s + b.price, 0);
  const upcomingTrips = trips.filter(t => new Date(t.departureTime) > new Date() && (!t.status || t.status === 'scheduled'));
  const seatsTotal = upcomingTrips.reduce((s, t) => s + t.availableSeats.length + t.bookedSeats.length, 0);
  const seatsBooked = upcomingTrips.reduce((s, t) => s + t.bookedSeats.length, 0);
  const occupancy = seatsTotal ? Math.round((seatsBooked / seatsTotal) * 100) : 0;
  const cancelRate = bookings.length ? Math.round((bookings.filter(b => b.status === 'cancelled').length / bookings.length) * 100) : 0;
  const todayRevenue = active.filter(b => isSameDay(new Date(b.createdAt), new Date())).reduce((s, b) => s + b.price, 0);

  const revenueData = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    return {
      name: format(d, 'EEE'),
      revenue: active.filter(b => isSameDay(new Date(b.createdAt), d)).reduce((s, b) => s + b.price, 0),
    };
  }), [bookings]);

  const routeData = useMemo(() => {
    const counts: Record<string, number> = {};
    active.forEach(b => { const k = `${b.origin} → ${b.destination}`; counts[k] = (counts[k] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [bookings]);

  const nextDepartures = [...upcomingTrips].sort((a, b) => a.departureTime.localeCompare(b.departureTime)).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Wallet} label="Revenue" value={formatNaira(revenue)} hint={`${formatNaira(todayRevenue)} today`} accent="bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
        <Kpi icon={Ticket} label="Active bookings" value={active.length} hint={`${cancelRate}% of all bookings cancelled`} accent="bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400" />
        <Kpi icon={Gauge} label="Seat occupancy" value={`${occupancy}%`} hint={`${seatsBooked} of ${seatsTotal} seats on upcoming trips`} accent="bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" />
        <Kpi icon={Truck} label="Fleet" value={vehicles.length} hint={`${upcomingTrips.length} upcoming trips scheduled`} accent="bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className={`${card} p-6 lg:col-span-3`}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-bold text-neutral-900 dark:text-white flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-600" /> Revenue, last 7 days</h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#8884d822" />
                <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} />
                <YAxis fontSize={11} axisLine={false} tickLine={false} tickFormatter={(v: number) => formatNaira(v)} width={80} />
                <ReTooltip formatter={(v) => formatNaira(Number(v))} cursor={{ fill: '#2563eb11' }} contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${card} p-6 lg:col-span-2`}>
          <h3 className="font-bold text-neutral-900 dark:text-white flex items-center gap-2 mb-5"><Route className="h-4 w-4 text-violet-600" /> Top routes</h3>
          {routeData.length === 0 ? (
            <p className="text-sm text-neutral-500 py-16 text-center">No bookings yet.</p>
          ) : (
            <>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={routeData} innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                      {routeData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <ReTooltip formatter={(v) => `${v} bookings`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 mt-3">
                {routeData.map((r, i) => (
                  <li key={r.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300 truncate"><span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />{r.name}</span>
                    <span className="font-semibold text-neutral-900 dark:text-white">{r.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${card} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-neutral-900 dark:text-white">Next departures</h3>
            <button onClick={() => goTo('trips')} className="text-sm font-semibold text-blue-600">Manage trips →</button>
          </div>
          {nextDepartures.length === 0 ? <p className="text-sm text-neutral-500">No upcoming trips.</p> : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {nextDepartures.map(t => {
                const total = t.availableSeats.length + t.bookedSeats.length;
                const pct = total ? Math.round((t.bookedSeats.length / total) * 100) : 0;
                return (
                  <li key={t.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-neutral-900 dark:text-white truncate">{t.origin} → {t.destination}</div>
                      <div className="text-xs text-neutral-500">{format(new Date(t.departureTime), 'EEE d MMM, h:mm a')} · {t.vehicleName}</div>
                    </div>
                    <div className="w-28 shrink-0">
                      <div className="flex justify-between text-[11px] text-neutral-500 mb-1"><span>{t.bookedSeats.length}/{total}</span><span>{pct}%</span></div>
                      <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden"><div className="h-full bg-blue-600" style={{ width: `${pct}%` }} /></div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={`${card} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-neutral-900 dark:text-white">Recent bookings</h3>
            <button onClick={() => goTo('bookings')} className="text-sm font-semibold text-blue-600">View all →</button>
          </div>
          {bookings.length === 0 ? <p className="text-sm text-neutral-500">No bookings yet.</p> : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {bookings.slice(0, 5).map(b => (
                <li key={b.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-neutral-900 dark:text-white truncate">{b.userName}</div>
                    <div className="text-xs text-neutral-500 truncate">{b.origin} → {b.destination} · Seat {b.seatNumber} · {format(new Date(b.createdAt), 'd MMM, h:mm a')}</div>
                  </div>
                  <StatusPill status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Bookings */

function AdminBookings({ bookings }: { bookings: Booking[] }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | Booking['status']>('all');

  const shown = bookings.filter(b => {
    if (filter !== 'all' && b.status !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || [b.userName, b.userEmail, b.origin, b.destination, b.seatNumber, b.id].some(v => v?.toLowerCase().includes(q));
  });

  const updateStatus = async (booking: Booking, status: Booking['status']) => {
    if (status === 'cancelled' && !window.confirm(`Cancel ${booking.userName}'s booking and release seat ${booking.seatNumber}?`)) return;
    try {
      await setBookingStatus(booking, status);
      toast.success(`Booking marked as ${status}.`);
    } catch (error) {
      if (error instanceof Error && error.message.includes('already been taken')) return toast.error(error.message);
      report(error, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  const remove = async (booking: Booking) => {
    if (!window.confirm('Permanently delete this booking?')) return;
    try {
      await deleteBookingAndFreeSeat(booking);
      toast.success('Booking deleted.');
    } catch (error) {
      report(error, OperationType.DELETE, `bookings/${booking.id}`);
    }
  };

  const counts = {
    all: bookings.length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    pending: bookings.filter(b => b.status === 'pending').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, route, seat…" className={`${field} pl-10`} />
        </div>
        <div className="flex gap-1 overflow-x-auto">
          {(Object.keys(counts) as (keyof typeof counts)[]).map(k => (
            <button key={k} onClick={() => setFilter(k)} className={`px-3.5 py-2 rounded-lg text-sm font-semibold capitalize whitespace-nowrap ${filter === k ? 'bg-blue-600 text-white' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900'}`}>
              {k} <span className="opacity-70">({counts[k]})</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? <Empty icon={Ticket} title="No bookings found" hint={bookings.length ? 'Try another search or filter.' : 'Bookings will appear here as travellers book seats.'} /> : (
        <div className={`${card} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-neutral-50 dark:bg-neutral-900/60 text-xs text-neutral-500">
                  <th className="px-5 py-3 font-semibold">Traveller</th>
                  <th className="px-5 py-3 font-semibold">Trip</th>
                  <th className="px-5 py-3 font-semibold">Seat · Fare</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
                {shown.map(b => (
                  <tr key={b.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-neutral-900 dark:text-white">{b.userName}</div>
                      <div className="text-xs text-neutral-500">{b.userEmail}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap">{b.origin} → {b.destination}</div>
                      <div className="text-xs text-neutral-500 whitespace-nowrap">{format(new Date(b.date), 'EEE d MMM, h:mm a')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">{b.seatNumber}</span>
                      <span className="text-neutral-500"> · {formatNaira(b.price)}</span>
                    </td>
                    <td className="px-5 py-3.5"><StatusPill status={b.status} /></td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        {b.status !== 'confirmed' && (
                          <button title="Confirm" onClick={() => updateStatus(b, 'confirmed')} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"><Check className="h-4 w-4" /></button>
                        )}
                        {b.status !== 'cancelled' && (
                          <button title="Cancel" onClick={() => updateStatus(b, 'cancelled')} className="p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"><X className="h-4 w-4" /></button>
                        )}
                        <button title="Delete" onClick={() => remove(b)} className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- Trips */

function AdminTrips({ trips, vehicles, bookings }: { trips: Trip[]; vehicles: Vehicle[]; bookings: Booking[] }) {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [price, setPrice] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [show, setShow] = useState<'upcoming' | 'past'>('upcoming');

  const usableVehicles = vehicles.filter(v => v.status === 'active');
  const now = new Date();
  const list = trips
    .filter(t => (show === 'upcoming' ? new Date(t.departureTime) > now : new Date(t.departureTime) <= now))
    .sort((a, b) => show === 'upcoming' ? a.departureTime.localeCompare(b.departureTime) : b.departureTime.localeCompare(a.departureTime));

  const scheduleTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;
    if (new Date(departureTime) <= new Date()) return toast.error('Departure time must be in the future.');
    if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) return toast.error('Origin and destination must be different.');
    if (Number(price) <= 0) return toast.error('Enter a price greater than zero.');

    setSaving(true);
    try {
      await addDoc(collection(db, 'trips'), {
        vehicleId,
        vehicleName: vehicle.name,
        origin: origin.trim(),
        destination: destination.trim(),
        departureTime: new Date(departureTime).toISOString(),
        price: Number(price),
        availableSeats: Array.from({ length: vehicle.capacity }, (_, i) => `S${i + 1}`),
        bookedSeats: [],
        status: 'scheduled'
      });
      toast.success(`Trip scheduled: ${origin.trim()} → ${destination.trim()}.`);
      setOrigin(''); setDestination(''); setPrice(''); setDepartureTime('');
    } catch (err) {
      report(err, OperationType.CREATE, 'trips');
    } finally {
      setSaving(false);
    }
  };

  const activeBookingsFor = (tripId?: string) => bookings.filter(b => b.tripId === tripId && b.status !== 'cancelled').length;

  const cancelTrip = async (t: Trip) => {
    const n = activeBookingsFor(t.id);
    if (!window.confirm(`Cancel ${t.origin} → ${t.destination}?${n ? ` ${n} active booking(s) will be cancelled too.` : ''}`)) return;
    try {
      for (const b of bookings.filter(b => b.tripId === t.id && b.status !== 'cancelled')) await setBookingStatus(b, 'cancelled');
      await updateDoc(doc(db, 'trips', t.id!), { status: 'cancelled' });
      toast.success('Trip cancelled.');
    } catch (err) {
      report(err, OperationType.UPDATE, `trips/${t.id}`);
    }
  };

  const deleteTrip = async (t: Trip) => {
    if (activeBookingsFor(t.id) > 0) return toast.error('This trip has active bookings. Cancel the trip instead of deleting it.');
    if (!window.confirm('Delete this trip permanently?')) return;
    try {
      await deleteDoc(doc(db, 'trips', t.id!));
      toast.success('Trip deleted.');
    } catch (err) {
      report(err, OperationType.DELETE, `trips/${t.id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form onSubmit={scheduleTrip} className={`${card} p-6 space-y-4 lg:sticky lg:top-24`}>
        <h3 className="font-bold text-neutral-900 dark:text-white flex items-center gap-2"><Plus className="h-4 w-4 text-blue-600" /> Schedule a trip</h3>
        <div>
          <label className={label}>Vehicle</label>
          <select value={vehicleId} onChange={e => setVehicleId(e.target.value)} required className={field}>
            <option value="">{usableVehicles.length ? 'Select a vehicle' : 'Add an active vehicle first'}</option>
            {usableVehicles.map(v => <option key={v.id} value={v.id}>{v.name} · {v.capacity} seats</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>From</label><input value={origin} onChange={e => setOrigin(e.target.value)} placeholder="Lagos" required className={field} /></div>
          <div><label className={label}>To</label><input value={destination} onChange={e => setDestination(e.target.value)} placeholder="Abuja" required className={field} /></div>
        </div>
        <div><label className={label}>Departure</label><input type="datetime-local" value={departureTime} onChange={e => setDepartureTime(e.target.value)} required className={`${field} dark:[color-scheme:dark]`} /></div>
        <div><label className={label}>Price per seat (₦)</label><input type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} placeholder="25000" required className={field} /></div>
        <button disabled={saving || !usableVehicles.length} className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50">
          {saving ? 'Scheduling…' : 'Schedule trip'}
        </button>
      </form>

      <div className="lg:col-span-2 space-y-4">
        <div className="flex gap-1">
          {(['upcoming', 'past'] as const).map(k => (
            <button key={k} onClick={() => setShow(k)} className={`px-3.5 py-2 rounded-lg text-sm font-semibold capitalize ${show === k ? 'bg-blue-600 text-white' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900'}`}>{k}</button>
          ))}
        </div>
        {list.length === 0 ? <Empty icon={Route} title={`No ${show} trips`} hint={show === 'upcoming' ? 'Use the form to schedule the first one.' : 'Completed trips will show here.'} /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map(t => {
              const total = t.availableSeats.length + t.bookedSeats.length;
              const pct = total ? Math.round((t.bookedSeats.length / total) * 100) : 0;
              const departed = new Date(t.departureTime) <= now;
              const status = t.status === 'cancelled' ? 'cancelled' : departed ? 'departed' : 'scheduled';
              return (
                <div key={t.id} className={`${card} p-5`}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white">{t.origin} <ArrowRight className="h-4 w-4 text-neutral-400" /> {t.destination}</div>
                      <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {format(new Date(t.departureTime), 'EEE d MMM yyyy, h:mm a')}</div>
                    </div>
                    <StatusPill status={status} />
                  </div>
                  <div className="flex items-center justify-between text-sm mb-3">
                    <span className="text-neutral-500 flex items-center gap-1.5"><Bus className="h-4 w-4" /> {t.vehicleName}</span>
                    <span className="font-bold text-neutral-900 dark:text-white">{formatNaira(t.price)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-neutral-500 mb-1"><span>{t.bookedSeats.length} of {total} seats booked</span><span>{pct}%</span></div>
                  <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden"><div className={`h-full ${pct > 80 ? 'bg-red-500' : pct > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
                  <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-900">
                    {status === 'scheduled' && (
                      <button onClick={() => cancelTrip(t)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40">Cancel trip</button>
                    )}
                    <button onClick={() => deleteTrip(t)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Vehicles */

function AdminVehicles({ vehicles, trips }: { vehicles: Vehicle[]; trips: Trip[] }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<Vehicle['type']>('bus');
  const [capacity, setCapacity] = useState('18');
  const [licensePlate, setLicensePlate] = useState('');
  const [saving, setSaving] = useState(false);

  const addVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(capacity);
    if (cap < 1 || cap > 80) return toast.error('Capacity must be between 1 and 80 seats.');
    setSaving(true);
    try {
      await addDoc(collection(db, 'vehicles'), { name: name.trim(), type, capacity: cap, licensePlate: licensePlate.trim().toUpperCase(), status: 'active' });
      toast.success(`${name.trim()} added to the fleet.`);
      setName(''); setLicensePlate('');
    } catch (err) {
      report(err, OperationType.CREATE, 'vehicles');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (v: Vehicle, status: Vehicle['status']) => {
    try {
      await updateDoc(doc(db, 'vehicles', v.id!), { status });
      toast.success(`${v.name} is now ${status}.`);
    } catch (err) {
      report(err, OperationType.UPDATE, `vehicles/${v.id}`);
    }
  };

  const upcomingTripsFor = (id?: string) => trips.filter(t => t.vehicleId === id && new Date(t.departureTime) > new Date() && t.status !== 'cancelled').length;

  const deleteVehicle = async (v: Vehicle) => {
    if (upcomingTripsFor(v.id) > 0) return toast.error(`${v.name} has upcoming trips. Set it inactive instead.`);
    if (!window.confirm(`Delete ${v.name}?`)) return;
    try {
      await deleteDoc(doc(db, 'vehicles', v.id!));
      toast.success('Vehicle deleted.');
    } catch (err) {
      report(err, OperationType.DELETE, `vehicles/${v.id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form onSubmit={addVehicle} className={`${card} p-6 space-y-4 lg:sticky lg:top-24`}>
        <h3 className="font-bold text-neutral-900 dark:text-white flex items-center gap-2"><Plus className="h-4 w-4 text-blue-600" /> Add a vehicle</h3>
        <div><label className={label}>Name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Toyota Coaster 01" required className={field} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Type</label>
            <select value={type} onChange={e => setType(e.target.value as Vehicle['type'])} className={field}>
              <option value="bus">Bus</option><option value="van">Van</option><option value="car">Car</option>
            </select>
          </div>
          <div><label className={label}>Seats</label><input type="number" min="1" max="80" value={capacity} onChange={e => setCapacity(e.target.value)} required className={field} /></div>
        </div>
        <div><label className={label}>Plate number</label><input value={licensePlate} onChange={e => setLicensePlate(e.target.value)} placeholder="LSD-123-AB" required className={`${field} uppercase`} /></div>
        <button disabled={saving} className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50">{saving ? 'Saving…' : 'Add vehicle'}</button>
      </form>

      <div className="lg:col-span-2">
        {vehicles.length === 0 ? <Empty icon={Truck} title="No vehicles yet" hint="Add your first bus or van to start scheduling trips." /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {vehicles.map(v => (
              <div key={v.id} className={`${card} p-5`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0"><Bus className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <div className="font-bold text-neutral-900 dark:text-white truncate">{v.name}</div>
                      <div className="text-xs text-neutral-500 font-mono">{v.licensePlate}</div>
                    </div>
                  </div>
                  <StatusPill status={v.status} />
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 py-2"><div className="text-sm font-bold text-neutral-900 dark:text-white capitalize">{v.type}</div><div className="text-[11px] text-neutral-500">Type</div></div>
                  <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 py-2"><div className="text-sm font-bold text-neutral-900 dark:text-white">{v.capacity}</div><div className="text-[11px] text-neutral-500">Seats</div></div>
                  <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 py-2"><div className="text-sm font-bold text-neutral-900 dark:text-white">{upcomingTripsFor(v.id)}</div><div className="text-[11px] text-neutral-500">Upcoming</div></div>
                </div>
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-900">
                  <select value={v.status} onChange={e => setStatus(v, e.target.value as Vehicle['status'])} className="text-xs px-2 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 dark:text-white" aria-label="Vehicle status">
                    <option value="active">Active</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option>
                  </select>
                  <button onClick={() => deleteVehicle(v)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- Page */

const TABS: { id: AdminTab; label: string; icon: typeof Bus }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: Ticket },
  { id: 'trips', label: 'Trips', icon: Route },
  { id: 'vehicles', label: 'Fleet', icon: Truck },
];

export default function Admin() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  // One live listener per collection, shared by every tab.
  useEffect(() => {
    const unsubs = [
      onSnapshot(query(collection(db, 'bookings'), orderBy('createdAt', 'desc')),
        s => setBookings(s.docs.map(d => ({ id: d.id, ...d.data() } as Booking))),
        e => report(e, OperationType.LIST, 'bookings')),
      onSnapshot(query(collection(db, 'trips'), orderBy('departureTime', 'asc')),
        s => setTrips(s.docs.map(d => ({ id: d.id, ...d.data() } as Trip))),
        e => report(e, OperationType.LIST, 'trips')),
      onSnapshot(query(collection(db, 'vehicles'), orderBy('name', 'asc')),
        s => setVehicles(s.docs.map(d => ({ id: d.id, ...d.data() } as Vehicle))),
        e => report(e, OperationType.LIST, 'vehicles')),
    ];
    return () => unsubs.forEach(u => u());
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">Admin dashboard</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1 flex items-center gap-1.5"><Calendar className="h-4 w-4" /> {format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        </div>
        <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl overflow-x-auto">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-all ${activeTab === t.id ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        {activeTab === 'overview' && <Overview bookings={bookings} trips={trips} vehicles={vehicles} goTo={setActiveTab} />}
        {activeTab === 'bookings' && <AdminBookings bookings={bookings} />}
        {activeTab === 'trips' && <AdminTrips trips={trips} vehicles={vehicles} bookings={bookings} />}
        {activeTab === 'vehicles' && <AdminVehicles vehicles={vehicles} trips={trips} />}
      </motion.div>
    </div>
  );
}
