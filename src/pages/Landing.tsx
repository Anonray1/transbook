import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { motion } from 'motion/react';
import { Bus, Shield, Zap, Globe, ArrowRight, Star } from 'lucide-react';

export default function Landing() {
  const { user } = useAuth();

  // If user is already logged in, send them to dashboard
  if (user) return <Navigate to="/dashboard" />;

  return (
    <div className="relative overflow-hidden">
      {/* Hero Section */}
      <section className="relative pt-20 pb-32 flex flex-col items-center">
        {/* Background Gradients */}
        <div className="absolute top-0 -z-10 h-full w-full bg-white dark:bg-neutral-950">
          <div className="absolute bottom-auto left-auto right-0 top-0 h-[500px] w-[500px] -translate-x-[30%] translate-y-[20%] rounded-full bg-[rgba(37,99,235,0.15)] opacity-50 blur-[80px]"></div>
          <div className="absolute bottom-0 left-0 right-auto top-auto h-[600px] w-[600px] translate-x-[20%] -translate-y-[20%] rounded-full bg-[rgba(147,51,234,0.15)] opacity-50 blur-[100px]"></div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-4xl px-4"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-8 border border-blue-100 dark:border-blue-900/50">
            <Star className="h-3 w-3 fill-current" />
            <span>The Future of Travel is Here</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 mb-6 leading-tight">
            Book Your Next <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 dark:from-blue-400 dark:via-purple-400 dark:to-indigo-400">Great Adventure</span>
          </h1>
          
          <p className="text-lg md:text-xl text-neutral-600 dark:text-neutral-400 mb-10 max-w-2xl mx-auto">
            Experience the most seamless transport booking system ever built. Fast, reliable, and designed for the modern traveler.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold transition-all shadow-xl shadow-blue-200 dark:shadow-none flex items-center justify-center gap-2 group"
            >
              Get Started for Free
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-4 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-800 rounded-2xl font-bold hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all flex items-center justify-center"
            >
              Log in to Dashboard
            </Link>
          </div>
        </motion.div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-32 w-full max-w-6xl px-4">
          {[
            {
              icon: Zap,
              title: 'Lightning Fast',
              desc: 'Book your tickets in under 60 seconds with our optimized booking flow.',
              color: 'text-amber-500',
              bg: 'bg-amber-50 dark:bg-amber-900/20'
            },
            {
              icon: Shield,
              title: 'Secure Payments',
              desc: 'Your data is protected by industry-standard encryption and Firebase security.',
              color: 'text-green-500',
              bg: 'bg-green-50 dark:bg-green-900/20'
            },
            {
              icon: Globe,
              title: 'Global Routes',
              desc: 'Access hundreds of destinations across the country with a single click.',
              color: 'text-blue-500',
              bg: 'bg-blue-50 dark:bg-blue-900/20'
            }
          ].map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + index * 0.1 }}
              className="p-8 rounded-3xl bg-white dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all"
            >
              <div className={`p-4 rounded-2xl ${item.bg} ${item.color} w-fit mb-6`}>
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mb-3">{item.title}</h3>
              <p className="text-neutral-500 dark:text-neutral-400">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Social Proof Section */}
      <section className="py-20 bg-neutral-100/50 dark:bg-neutral-900/50 border-y border-neutral-200 dark:border-neutral-800">
        <div className="container mx-auto px-4 text-center">
          <p className="text-xs font-bold text-neutral-400 uppercase tracking-[0.2em] mb-12">Trusted by over 10,000+ Travelers</p>
          <div className="flex flex-wrap justify-center items-center gap-12 grayscale opacity-40 hover:grayscale-0 hover:opacity-100 transition-all duration-500">
             {/* Use text instead of non-existent images for logos for a portfolio look */}
             <span className="text-2xl font-black italic tracking-tighter">TRAVELER</span>
             <span className="text-2xl font-black italic tracking-tighter text-blue-600">VOYAGE</span>
             <span className="text-2xl font-black italic tracking-tighter">WAYFARER</span>
             <span className="text-2xl font-black italic tracking-tighter text-purple-600">NOMAD</span>
          </div>
        </div>
      </section>
      
      {/* Visual Accent */}
      <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-gradient-to-t from-blue-600/10 dark:from-blue-600/5 to-transparent blur-3xl rounded-[100%] pointer-events-none"></div>
    </div>
  );
}
