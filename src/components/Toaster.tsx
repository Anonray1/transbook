import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: string }

// A tiny global toast store, so any file (even non-React ones like firebase.ts) can show a message.
let listeners: ((t: ToastItem) => void)[] = [];
let nextId = 1;

function push(kind: ToastKind, message: string) {
  const item = { id: nextId++, kind, message };
  listeners.forEach(l => l(item));
}

export const toast = {
  success: (message: string) => push('success', message),
  error: (message: string) => push('error', message),
  info: (message: string) => push('info', message),
};

const STYLES: Record<ToastKind, { icon: typeof Info; cls: string }> = {
  success: { icon: CheckCircle2, cls: 'text-emerald-600 dark:text-emerald-400' },
  error: { icon: AlertCircle, cls: 'text-red-600 dark:text-red-400' },
  info: { icon: Info, cls: 'text-blue-600 dark:text-blue-400' },
};

export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const listener = (t: ToastItem) => {
      setItems(prev => [...prev.slice(-2), t]);
      setTimeout(() => setItems(prev => prev.filter(i => i.id !== t.id)), 5000);
    };
    listeners.push(listener);
    return () => { listeners = listeners.filter(l => l !== listener); };
  }, []);

  return (
    <div className="fixed top-20 inset-x-0 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none">
      <AnimatePresence>
        {items.map(t => {
          const { icon: Icon, cls } = STYLES[t.kind];
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.97 }}
              role="status"
              className="pointer-events-auto w-full max-w-md flex items-start gap-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-3 shadow-xl"
            >
              <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${cls}`} />
              <p className="flex-1 text-sm text-neutral-800 dark:text-neutral-200">{t.message}</p>
              <button onClick={() => setItems(prev => prev.filter(i => i.id !== t.id))} className="text-neutral-400 hover:text-neutral-600" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
