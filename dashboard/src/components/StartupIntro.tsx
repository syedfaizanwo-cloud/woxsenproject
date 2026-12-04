"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, LockKeyhole, Activity } from "lucide-react";

export default function StartupIntro({
  children,
}: {
  children: React.ReactNode;
}) {
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowIntro(false), 3800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {children}

      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="agentlock-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden bg-[#030611]"
          >
            {/* Background grid */}
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(59,130,246,.3) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,.3) 1px, transparent 1px)",
                backgroundSize: "45px 45px",
              }}
            />

            {/* Blue glow */}
            <motion.div
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.15, 0.35, 0.15],
              }}
              transition={{ duration: 4, repeat: Infinity }}
              className="absolute left-[15%] top-[20%] h-80 w-80 rounded-full bg-blue-600/30 blur-[120px]"
            />

            {/* Red glow */}
            <motion.div
              animate={{
                scale: [1.2, 1, 1.2],
                opacity: [0.12, 0.3, 0.12],
              }}
              transition={{ duration: 4, repeat: Infinity }}
              className="absolute bottom-[10%] right-[15%] h-80 w-80 rounded-full bg-red-600/25 blur-[120px]"
            />

            <div className="relative z-10 flex flex-col items-center px-5 text-center">

              {/* Animated shield */}
              <div className="relative mb-12 flex h-56 w-56 items-center justify-center">

                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 12,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  className="absolute inset-0 rounded-full border border-blue-500/30 border-t-blue-400 border-r-red-500/70"
                />

                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{
                    duration: 18,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  className="absolute inset-5 rounded-full border border-dashed border-red-500/30 border-b-blue-400/60"
                />

                <motion.div
                  animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.4, 0.2] }}
                  transition={{ duration: 2.5, repeat: Infinity }}
                  className="absolute h-36 w-36 rounded-full bg-blue-500/30 blur-3xl"
                />

                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  className="relative flex h-28 w-28 items-center justify-center rounded-[30px] border border-blue-400/40 bg-[#0b1428] shadow-[0_0_60px_rgba(37,99,235,0.3)]"
                >
                  <ShieldCheck className="h-16 w-16 text-blue-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.8)]" />

                  <motion.div
                    animate={{ opacity: [0, 0.8, 0], scale: [0.8, 1.5, 1.8] }}
                    transition={{ duration: 2.4, repeat: Infinity }}
                    className="absolute inset-0 rounded-[30px] border border-red-400/70"
                  />
                </motion.div>

                {/* Orbiting red and blue points */}
                {[0, 1, 2, 3].map((item) => (
                  <motion.div
                    key={item}
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 7 + item * 3,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="absolute inset-0"
                  >
                    <div
                      className={`absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full ${
                        item % 2 === 0
                          ? "bg-blue-400 shadow-[0_0_15px_#3b82f6]"
                          : "bg-red-500 shadow-[0_0_15px_#ef4444]"
                      }`}
                    />
                  </motion.div>
                ))}
              </div>

              {/* Brand name */}
              <motion.div
                initial={{ opacity: 0, y: 20, filter: "blur(12px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 1.2, ease: "easeOut" }}
              >
                <h1 className="text-5xl font-black tracking-[0.16em] sm:text-7xl">
                  <span className="text-blue-400 drop-shadow-[0_0_22px_rgba(59,130,246,0.65)]">
                    AGENT
                  </span>
                  <span className="text-red-500 drop-shadow-[0_0_22px_rgba(239,68,68,0.65)]">
                    LOCK
                  </span>
                </h1>

                <p className="mt-4 text-[10px] font-medium tracking-[0.48em] text-slate-400 sm:text-xs">
                  AUTONOMOUS AI SECURITY GATEWAY
                </p>
              </motion.div>

              {/* Initialization line */}
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "220px" }}
                transition={{ delay: 0.7, duration: 1.2 }}
                className="mt-10 h-px bg-gradient-to-r from-transparent via-blue-400 to-red-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]"
              />

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.2 }}
                className="mt-6 flex items-center gap-3"
              >
                <LockKeyhole className="h-3.5 w-3.5 text-blue-400" />
                <span className="text-[9px] tracking-[0.35em] text-slate-400">
                  INITIALIZING AGENTLOCK
                </span>
                <Activity className="h-3.5 w-3.5 text-red-400" />
              </motion.div>

              {/* Animated loading indicator */}
              <div className="mt-7 flex gap-2">
                {[0, 1, 2, 3, 4].map((item) => (
                  <motion.div
                    key={item}
                    animate={{
                      opacity: [0.2, 1, 0.2],
                      scaleY: [0.6, 1.4, 0.6],
                    }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: item * 0.15,
                    }}
                    className={`h-3 w-1 rounded-full ${
                      item % 2 === 0 ? "bg-blue-400" : "bg-red-500"
                    }`}
                  />
                ))}
              </div>

              <p className="mt-12 text-[8px] tracking-[0.3em] text-slate-600">
                AGENTLOCK 2.0 · SECURITY OPERATIONS
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
