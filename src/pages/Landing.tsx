import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { motion } from 'motion/react';
import {
  Bus, Shield, ArrowRight, Sparkles, MapPin, Armchair, Ticket, Search, Clock, MessageCircle
} from 'lucide-react';

const POPULAR_ROUTES = [
  { from: 'Lagos', to: 'Abuja', hours: '~10 hrs' },
  { from: 'Lagos', to: 'Ibadan', hours: '~2 hrs' },
  { from: 'Abuja', to: 'Kaduna', hours: '~3 hrs' },
  { from: 'Port Harcourt', to: 'Enugu', hours: '~4 hrs' },
  { from: 'Benin City', to: 'Lagos', hours: '~5 hrs' },
  { from: 'Kano', to: 'Abuja', hours: '~5 hrs' },
];

const STEPS = [
  { icon: Search, title: 'Search a route', desc: 'Enter where you are leaving from and where you are going.' },
  { icon: Armchair, title: 'Pick your seat', desc: 'Choose exactly where you sit on a live seat map. Taken seats are locked instantly.' },
  { icon: Ticket, title: 'Get your ticket', desc: 'Pay, then receive a digital ticket on screen and a confirmation by email.' },
];

const FEATURES = [
  { icon: Sparkles, title: 'AI travel assistant', desc: 'Ask in plain English. It finds trips, explains every step and takes you to the right page.', color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-900/20' },
  { icon: Armchair, title: 'Live seat selection', desc: 'Seats update in real time, and two people can never book the same seat.', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
  { icon: Ticket, title: 'Digital tickets', desc: 'Your tickets and trip history are always in your account. Cancel anytime before travel.', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20' },
  { icon: Shield, title: 'Secure by design', desc: 'Firebase authentication and server-enforced security rules protect every booking.', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
];

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
};

export default function Landing() {
  const { user } = useAuth();

  // If user is already logged in, send them to dashboard
  if (user) return <Navigate to="/dashboard" />;

  return (
    <div className="relative -mt-8 overflow-hidden">
      {/* Hero */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="absolute inset-0 -z-10">
          <div className="absolute right-0 top-0 h-[420px] w-[420px] rounded-full bg-blue-500/15 blur-[90px]" />
          <div className="absolute left-0 bottom-0 h-[380px] w-[380px] rounded-full bg-emerald-500/10 blur-[90px]" />
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold mb-6 border border-emerald-100 dark:border-emerald-900/50">
              <MapPin className="h-3.5 w-3.5" />
              Inter-city travel across Nigeria
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-neutral-900 dark:text-white leading-[1.05] mb-6">
              Book your bus seat <span className="text-blue-600 dark:text-blue-400">in minutes</span>, not at the park.
            </h1>
            <p className="text-lg text-neutral-600 dark:text-neutral-400 mb-8 max-w-xl">
              TransBook lets you search trips, choose your exact seat and get a digital ticket from your phone,
              with an AI assistant ready to help at every step.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/register"
                className="px-7 py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 group"
              >
                Create free account
                <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/login"
                className="px-7 py-3.5 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-800 rounded-xl font-bold hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all flex items-center justify-center"
              >
                I already have an account
              </Link>
            </div>
          </motion.div>

          {/* Ticket preview */}
          <motion.div
            initial={{ opacity: 0, y: 30, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 2 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="hidden md:block"
          >
            <div className="relative mx-auto max-w-md">
              <div className="rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-8 shadow-2xl shadow-blue-900/30">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-2 font-bold"><Bus className="h-5 w-5" /> TransBook</div>
                  <span className="text-[10px] font-black uppercase tracking-widest bg-white/15 px-2 py-1 rounded-md">Confirmed</span>
                </div>
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <div className="text-xs uppercase tracking-widest opacity-70">From</div>
                    <div className="text-2xl font-extrabold">Lagos</div>
                  </div>
                  <ArrowRight className="h-6 w-6 opacity-70" />
                  <div className="text-right">
                    <div className="text-xs uppercase tracking-widest opacity-70">To</div>
                    <div className="text-2xl font-extrabold">Abuja</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 border-t border-dashed border-white/30 pt-6 text-sm">
                  <div><div className="text-[10px] uppercase tracking-widest opacity-70">Date</div><div className="font-bold">Fri</div></div>
                  <div><div className="text-[10px] uppercase tracking-widest opacity-70">Seat</div><div className="font-bold">A4</div></div>
                  <div><div className="text-[10px] uppercase tracking-widest opacity-70">Departs</div><div className="font-bold">07:30</div></div>
                </div>
              </div>
              {/* Assistant bubble */}
              <div className="absolute -bottom-8 -left-8 rotate-[-2deg] max-w-[260px] rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 shadow-xl">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-600 dark:text-violet-400 mb-1">
                  <Sparkles className="h-3.5 w-3.5" /> TransBook Assistant
                </div>
                <p className="text-sm text-neutral-700 dark:text-neutral-300">"I found a morning bus to Abuja. Want me to open the seat map?"</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Popular routes */}
      <section className="py-16 max-w-6xl mx-auto">
        <motion.div {...fadeUp} className="flex items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">Popular routes</h2>
            <p className="text-neutral-500 dark:text-neutral-400 mt-1">Sign in to see live schedules, prices and seats.</p>
          </div>
        </motion.div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {POPULAR_ROUTES.map((r, i) => (
            <motion.div key={`${r.from}-${r.to}`} {...fadeUp} transition={{ delay: i * 0.05 }}>
              <Link
                to="/register"
                className="group flex items-center justify-between p-5 rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-lg transition-all"
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-neutral-100">
                    {r.from} <ArrowRight className="h-4 w-4 text-neutral-400" /> {r.to}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-neutral-500 mt-1"><Clock className="h-3.5 w-3.5" /> {r.hours} by road</div>
                </div>
                <div className="h-9 w-9 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 max-w-6xl mx-auto">
        <motion.h2 {...fadeUp} className="text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white mb-8 text-center">
          How it works
        </motion.h2>
        <div className="grid md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => (
            <motion.div key={s.title} {...fadeUp} transition={{ delay: i * 0.1 }} className="relative p-6 rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
              <div className="absolute top-6 right-6 text-5xl font-black text-neutral-100 dark:text-neutral-900 select-none">{i + 1}</div>
              <div className="relative h-11 w-11 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-4">
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="relative font-bold text-lg text-neutral-900 dark:text-white mb-1">{s.title}</h3>
              <p className="relative text-sm text-neutral-500 dark:text-neutral-400">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-16 max-w-6xl mx-auto">
        <motion.h2 {...fadeUp} className="text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white mb-8 text-center">
          Why travellers use TransBook
        </motion.h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} {...fadeUp} transition={{ delay: i * 0.08 }} className="p-6 rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 hover:shadow-lg transition-shadow">
              <div className={`p-3 rounded-xl ${f.bg} ${f.color} w-fit mb-4`}>
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-neutral-900 dark:text-white mb-1">{f.title}</h3>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* AI call-out */}
      <section className="py-16 max-w-6xl mx-auto">
        <motion.div {...fadeUp} className="rounded-3xl bg-gradient-to-br from-violet-600 to-blue-600 p-8 md:p-12 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-sm font-bold opacity-90 mb-3"><Sparkles className="h-4 w-4" /> Powered by Google Gemini</div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">Not sure where to start? Just ask.</h2>
            <p className="opacity-90">
              Tap the sparkle button in the corner and ask things like "find me a bus to Abuja on Friday" or
              "how do I cancel my booking?" The assistant uses live trip data and takes you straight to the right page.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-white/15 px-5 py-4 text-sm font-medium backdrop-blur">
            <MessageCircle className="h-5 w-5 shrink-0" />
            Look for the <Sparkles className="inline h-4 w-4 mx-0.5" /> button, bottom right
          </div>
        </motion.div>
      </section>

      <footer className="mt-8 py-8 border-t border-neutral-200 dark:border-neutral-800 text-sm text-neutral-500 flex flex-col sm:flex-row items-center justify-between gap-2 max-w-6xl mx-auto">
        <div className="flex items-center gap-2 font-bold text-neutral-700 dark:text-neutral-300"><Bus className="h-4 w-4 text-blue-600" /> TransBook</div>
        <div>Transport booking system · Final year project</div>
      </footer>
    </div>
  );
}
