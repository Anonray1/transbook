import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, orderBy, query, doc, updateDoc, deleteDoc, addDoc, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Booking, Vehicle, Trip } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ClipboardList, Users, TrendingUp, Check, X, Trash2, Mail, Calendar, 
  MapPin, Bus, Plus, Clock, Tag, Settings, Save, AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';

import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

type AdminTab = 'dashboard' | 'bookings' | 'vehicles' | 'trips';

function AdminVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<'bus' | 'car' | 'van'>('bus');
  const [capacity, setCapacity] = useState(20);
  const [licensePlate, setLicensePlate] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'vehicles'), orderBy('name', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle)));
    });
  }, []);

  const addVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await addDoc(collection(db, 'vehicles'), {
        name,
        type,
        capacity,
        licensePlate,
        status: 'active'
      });
      setName('');
      setLicensePlate('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'vehicles');
    } finally {
      setLoading(false);
    }
  };

  const deleteVehicle = async (id: string) => {
    if (!window.confirm('Delete this vehicle?')) return;
    try {
      await deleteDoc(doc(db, 'vehicles', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `vehicles/${id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-1">
        <div className="bg-white dark:bg-neutral-950 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 mb-6">
            <Plus className="h-5 w-5 text-blue-600" />
            Add Vehicle
          </h3>
          <form onSubmit={addVehicle} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Vehicle Name</label>
              <input value={name} onChange={e => setName(e.target.value)} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Type</label>
                <select value={type} onChange={e => setType(e.target.value as any)} className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm">
                  <option value="bus">Bus</option>
                  <option value="van">Van</option>
                  <option value="car">Car</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Capacity</label>
                <input type="number" value={capacity} onChange={e => setCapacity(Number(e.target.value))} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">License Plate</label>
              <input value={licensePlate} onChange={e => setLicensePlate(e.target.value)} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm" />
            </div>
            <button disabled={loading} className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700">
              {loading ? 'Adding...' : 'Save Vehicle'}
            </button>
          </form>
        </div>
      </div>
      <div className="lg:col-span-2">
        <div className="bg-white dark:bg-neutral-950 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-neutral-50/50 dark:bg-neutral-900/50 border-b dark:border-neutral-800">
                <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase">Vehicle</th>
                <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase">Capacity</th>
                <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {vehicles.map(v => (
                <tr key={v.id}>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100">{v.name}</div>
                    <div className="text-xs text-neutral-500 uppercase">{v.licensePlate} • {v.type}</div>
                  </td>
                  <td className="px-6 py-4 text-neutral-600 dark:text-neutral-400 text-sm">{v.capacity} Seats</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold uppercase">{v.status}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => deleteVehicle(v.id!)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdminTrips() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [price, setPrice] = useState(0);
  const [departureTime, setDepartureTime] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsubVehicles = onSnapshot(query(collection(db, 'vehicles')), (s) => setVehicles(s.docs.map(d => ({ id: d.id, ...d.data() } as Vehicle))));
    const unsubTrips = onSnapshot(query(collection(db, 'trips'), orderBy('departureTime', 'asc')), (s) => setTrips(s.docs.map(d => ({ id: d.id, ...d.data() } as Trip))));
    
    return () => {
      unsubVehicles();
      unsubTrips();
    };
  }, []);

  const scheduleTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    setLoading(true);
    try {
      // Create available seats based on capacity
      const seats = Array.from({ length: vehicle.capacity }, (_, i) => `S${i + 1}`);
      await addDoc(collection(db, 'trips'), {
        vehicleId,
        vehicleName: vehicle.name,
        origin,
        destination,
        departureTime: new Date(departureTime).toISOString(),
        price,
        availableSeats: seats,
        bookedSeats: [],
        status: 'scheduled'
      });
      setOrigin('');
      setDestination('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'trips');
    } finally {
      setLoading(false);
    }
  };

  const deleteTrip = async (id: string) => {
    if (!window.confirm('Delete this trip?')) return;
    try {
      await deleteDoc(doc(db, 'trips', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trips/${id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
      <div className="lg:col-span-1">
        <div className="bg-white dark:bg-neutral-950 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 mb-6">
            <Plus className="h-5 w-5 text-blue-600" />
            Schedule Trip
          </h3>
          <form onSubmit={scheduleTrip} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Vehicle</label>
              <select value={vehicleId} onChange={e => setVehicleId(e.target.value)} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm">
                <option value="">Select Vehicle</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.name} ({v.capacity} seats)</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Route</label>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="From" value={origin} onChange={e => setOrigin(e.target.value)} required className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs" />
                <input placeholder="To" value={destination} onChange={e => setDestination(e.target.value)} required className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Departure</label>
              <input type="datetime-local" value={departureTime} onChange={e => setDepartureTime(e.target.value)} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm [color-scheme:dark]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Price ($)</label>
              <input type="number" value={price} onChange={e => setPrice(Number(e.target.value))} required className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm" />
            </div>
            <button disabled={loading} className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 transition-all">
              {loading ? 'Scheduling...' : 'Schedule Trip'}
            </button>
          </form>
        </div>
      </div>
      <div className="lg:col-span-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {trips.length === 0 && (
            <div className="md:col-span-2 text-center py-12 bg-neutral-50 dark:bg-neutral-900 rounded-2xl border border-dashed dark:border-neutral-800">
               <p className="text-neutral-400">No trips scheduled yet.</p>
            </div>
          )}
          {trips.map(t => (
            <div key={t.id} className="bg-white dark:bg-neutral-950 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm group">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2 px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded text-[10px] font-bold uppercase">
                  <Bus className="h-3 w-3" />
                  {t.vehicleName}
                </div>
                <button onClick={() => deleteTrip(t.id!)} className="text-neutral-300 hover:text-red-500 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <div className="flex items-center gap-3 mb-4">
                <div className="font-bold text-neutral-900 dark:text-neutral-100">{t.origin}</div>
                <div className="text-neutral-300">→</div>
                <div className="font-bold text-neutral-900 dark:text-neutral-100">{t.destination}</div>
              </div>
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {format(new Date(t.departureTime), 'PPp')}</div>
                <div className="font-bold text-green-600 dark:text-green-500">${t.price}</div>
              </div>
              <div className="mt-4 pt-4 border-t dark:border-neutral-900 flex items-center justify-between">
                <div className="text-[10px] text-neutral-400 uppercase font-bold">Seats: {t.bookedSeats.length} / {t.availableSeats.length + t.bookedSeats.length} Booked</div>
                <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-900 text-[10px] font-bold uppercase text-neutral-500">{t.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setBookings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking)));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'bookings');
    });
    return () => unsubscribe();
  }, []);

  const revenueData = React.useMemo(() => {
    const last7Days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = format(d, 'MMM d');
      const revenue = bookings
        .filter(b => format(new Date(b.createdAt), 'MMM d') === dateStr && b.status === 'confirmed')
        .reduce((sum, b) => sum + b.price, 0);
      return { name: dateStr, revenue };
    }).reverse();
    return last7Days;
  }, [bookings]);

  const routeData = React.useMemo(() => {
    const counts: Record<string, number> = {};
    bookings.forEach(b => {
      const key = `${b.origin} → ${b.destination}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [bookings]);

  const COLORS = ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

  const updateStatus = async (id: string, status: string) => {
    try {
      await updateDoc(doc(db, 'bookings', id), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${id}`);
    }
  };

  const deleteBooking = async (id: string) => {
    if (!window.confirm('Delete this booking?')) return;
    try {
      await deleteDoc(doc(db, 'bookings', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bookings/${id}`);
    }
  };

  const stats = {
    total: bookings.length,
    pending: bookings.filter(b => b.status === 'pending').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-100">Control Panel</h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Manage fleet, routes, and customer bookings</p>
        </div>
        <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl overflow-x-auto no-scrollbar">
           {(['dashboard', 'bookings', 'vehicles', 'trips'] as AdminTab[]).map(tab => (
             <button
               key={tab}
               onClick={() => setActiveTab(tab)}
               className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-all shrink-0 ${activeTab === tab ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
             >
               {tab}
             </button>
           ))}
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-neutral-950 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
                 <h3 className="text-sm font-black text-neutral-400 uppercase tracking-widest mb-6">Revenue (Last 7 Days)</h3>
                 <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                       <BarChart data={revenueData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#8884d822" />
                          <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                          <YAxis fontSize={10} axisLine={false} tickLine={false} />
                          <ReTooltip 
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Bar dataKey="revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                       </BarChart>
                    </ResponsiveContainer>
                 </div>
              </div>

              <div className="bg-white dark:bg-neutral-950 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
                 <h3 className="text-sm font-black text-neutral-400 uppercase tracking-widest mb-6">Route Distribution</h3>
                 <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                       <PieChart>
                          <Pie
                             data={routeData}
                             cx="50%"
                             cy="50%"
                             innerRadius={60}
                             outerRadius={80}
                             paddingAngle={5}
                             dataKey="value"
                          >
                             {routeData.map((entry, index) => (
                               <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                             ))}
                          </Pie>
                          <ReTooltip />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" />
                       </PieChart>
                    </ResponsiveContainer>
                 </div>
              </div>
           </div>

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-blue-600 p-6 rounded-3xl text-white">
                 <div className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-2">Total Earnings</div>
                 <div className="text-3xl font-black">${bookings.filter(b => b.status === 'confirmed').reduce((sum, b) => sum + b.price, 0)}</div>
              </div>
              <div className="bg-white dark:bg-neutral-950 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800">
                 <div className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">Avg Ticket Price</div>
                 <div className="text-3xl font-black text-neutral-900 dark:text-neutral-100">
                   ${bookings.length ? Math.round(bookings.reduce((sum, b) => sum + b.price, 0) / bookings.length) : 0}
                 </div>
              </div>
              <div className="bg-white dark:bg-neutral-950 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800">
                 <div className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">Completion Rate</div>
                 <div className="text-3xl font-black text-neutral-900 dark:text-neutral-100">
                   {bookings.length ? Math.round((bookings.filter(b => b.status === 'confirmed').length / bookings.length) * 100) : 0}%
                 </div>
              </div>
              <div className="bg-white dark:bg-neutral-950 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800">
                 <div className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">Fleet Load</div>
                 <div className="text-3xl font-black text-neutral-900 dark:text-neutral-100">68%</div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-neutral-950 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-2">Total Bookings</span>
              <div className="text-3xl font-bold text-neutral-900 dark:text-neutral-100">{stats.total}</div>
            </div>
            <div className="bg-white dark:bg-neutral-950 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-2">Active Trips</span>
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-500">{stats.confirmed}</div>
            </div>
            <div className="bg-white dark:bg-neutral-950 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-2">Pending Confirmation</span>
              <div className="text-3xl font-bold text-amber-600 dark:text-amber-500">{stats.pending}</div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-950 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-neutral-50/50 dark:bg-neutral-900/50 border-b dark:border-neutral-800">
                    <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Traveler</th>
                    <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Route & Seat</th>
                    <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-sm">
                  {bookings.map((booking) => (
                    <tr key={booking.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/50">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">{booking.userName}</div>
                        <div className="text-xs text-neutral-400">{booking.userEmail}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-neutral-700 dark:text-neutral-300 font-medium">{booking.origin} → {booking.destination}</div>
                        <div className="text-[10px] font-bold text-blue-500 uppercase mt-1">Seat {booking.seatNumber} • ${booking.price}</div>
                      </td>
                      <td className="px-6 py-4">
                         <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                           booking.status === 'confirmed' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                           booking.status === 'cancelled' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                           'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                         }`}>
                           {booking.status}
                         </span>
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        {booking.status === 'pending' && (
                          <button onClick={() => updateStatus(booking.id!, 'confirmed')} className="p-1 text-green-600 hover:bg-green-50 rounded"><Check className="h-4 w-4" /></button>
                        )}
                        <button onClick={() => deleteBooking(booking.id!)} className="p-1 text-red-600 hover:bg-red-50 rounded"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'vehicles' && <AdminVehicles />}
      {activeTab === 'trips' && <AdminTrips />}
    </div>
  );
}
