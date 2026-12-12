import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { waitForBackend, startKeepAlive } from '@/lib/keepAlive';

const MESSAGES = [
  'Waking up the server…',
  'Almost there, hang tight…',
  'First load takes ~15 seconds…',
  'Starting up, just a moment…',
];

/**
 * Shows a warm-up splash screen while the Render free-tier backend cold-starts.
 * Once the backend responds, renders children normally.
 */
const WakeUpScreen = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [msgIdx, setMsgIdx] = useState(0);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    // Rotate hint messages every 4 s
    const msgTimer = setInterval(() => {
      setMsgIdx(i => (i + 1) % MESSAGES.length);
    }, 4000);

    waitForBackend().then(ok => {
      clearInterval(msgTimer);
      if (!ok) setTimedOut(true);
      setReady(true);
      startKeepAlive();
    });

    return () => clearInterval(msgTimer);
  }, []);

  if (ready) return children;

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0A0F1F] px-6">
      {/* Animated logo */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="text-6xl mb-8 select-none"
      >
        🎉
      </motion.div>

      {/* Spinner */}
      <div className="w-10 h-10 rounded-full border-4 border-[#D4AF37]/20 border-t-[#D4AF37] animate-spin mb-8" />

      {/* Rotating hint messages */}
      <AnimatePresence mode="wait">
        <motion.p
          key={msgIdx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4 }}
          className="text-[#94A3B8] text-sm text-center"
        >
          {timedOut ? 'Server is taking longer than usual. Retrying…' : MESSAGES[msgIdx]}
        </motion.p>
      </AnimatePresence>

      <p className="text-[#94A3B8]/40 text-xs mt-4 text-center">
        Free hosting spins down when idle
      </p>
    </div>
  );
};

export default WakeUpScreen;
