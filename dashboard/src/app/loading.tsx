"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  LockKeyhole,
  Activity,
  Cpu,
  Network,
  Fingerprint,
} from "lucide-react";

export default function Loading() {
  const [progress, setProgress] = useState(0);
  const [statusIndex, setStatusIndex] = useState(0);

  const statuses = [
    "Initializing security gateway...",
    "Scanning agent permissions...",
    "Analyzing threat intelligence...",
    "Verifying security protocols...",
    "Establishing secure environment...",
  ];

  useEffect(() => {
    const progressTimer = setInterval(() => {
      setProgress((previous) =>
        previous >= 99 ? 0 : previous + Math.random() * 3
      );
    }, 100);

    const statusTimer = setInterval(() => {
      setStatusIndex((previous) => (previous + 1) % statuses.length);
    }, 2200);

    return () => {
      clearInterval(progressTimer);
      clearInterval(statusTimer);
    };
  }, []);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050914] px-5 text-white">

      {/* Background grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.13]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(59,130,246,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,.25) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Background glow */}
      <motion.div
        animate={{ scale: [1, 1.3, 1], opacity: [0.15, 0.3, 0.15] }}
        transition={{ duration: 5, repeat: Infinity }}
        className="absolute h-[500px] w-[500px] rounded-full bg-blue-600/20 blur-[130px]"
      />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
        className="pointer-events-none absolute h-[650px] w-[650px] rounded-full border border-blue-500/10"
      />

      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
        className="pointer-events-none absolute h-[480px] w-[480px] rounded-full border border-dashed border-blue-400/10"
      />

      {/* Main content */}
      <div className="relative z-10 flex w-full max-w-lg flex-col items-center">

        {/* Brand */}
        <motion.div
          initial={{ opacity: 0, y: -25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="mb-12 flex items-center gap-3"
        >
          <div className="rounded-xl border border-blue-400/30 bg-blue-500/10 p-3 shadow-[0_0_35px_rgba(37,99,235,0.2)]">
            <ShieldCheck className="h-7 w-7 text-blue-400" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-[0.18em]">
              AGENT<span className="text-blue-400">LOCK</span>
            </h1>
            <p className="mt-1 text-[9px] tracking-[0.35em] text-slate-500">
              AUTONOMOUS AI SECURITY
            </p>
          </div>
        </motion.div>

        {/* Animated shield */}
        <div className="relative mb-12 flex h-64 w-64 items-center justify-center">

          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border border-blue-400/20 border-t-blue-400"
          />

          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
            className="absolute inset-5 rounded-full border border-dashed border-cyan-400/30"
          />

          <motion.div
            animate={{ scale: [1, 1.12, 1], opacity: [0.2, 0.45, 0.2] }}
            transition={{ duration: 2.5, repeat: Infinity }}
            className="absolute h-40 w-40 rounded-full bg-blue-500/20 blur-3xl"
          />

          <motion.div
            animate={{ y: [0, -7, 0], scale: [1, 1.04, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="relative flex h-32 w-32 items-center justify-center rounded-[35px] border border-blue-400/40 bg-[#0b1932] shadow-[0_0_70px_rgba(37,99,235,0.3)]"
          >
            <ShieldCheck className="h-20 w-20 text-blue-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.8)]" />

            <motion.div
              animate={{ opacity: [0, 1, 0], scale: [0.7, 1.5, 2] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="absolute inset-0 rounded-[35px] border border-cyan-300"
            />
          </motion.div>

          {/* Orbiting icons */}
          {[LockKeyhole, Activity, Cpu, Fingerprint].map((Icon, index) => (
            <motion.div
              key={index}
              animate={{ rotate: 360 }}
              transition={{
                duration: 10 + index * 3,
                repeat: Infinity,
                ease: "linear",
              }}
              className="absolute h-full w-full"
            >
              <div
                className="absolute rounded-xl border border-blue-400/20 bg-[#0b1932] p-2.5 shadow-lg shadow-blue-500/10"
                style={{
                  top: index % 2 === 0 ? "0%" : "auto",
                  bottom: index % 2 === 0 ? "auto" : "0%",
                  left: index < 2 ? "auto" : "0%",
                  right: index < 2 ? "0%" : "auto",
                }}
              >
                <Icon className="h-4 w-4 text-cyan-400" />
              </div>
            </motion.div>
          ))}
        </div>

        {/* Loading text */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="w-full text-center"
        >
          <p className="mb-3 text-[10px] font-semibold tracking-[0.4em] text-blue-400">
            SECURE ENVIRONMENT INITIALIZATION
          </p>

          <h2 className="text-2xl font-semibold tracking-wide">
            Securing your AI ecosystem
          </h2>

          <p className="mt-3 h-5 text-sm text-slate-400">
            {statuses[statusIndex]}
          </p>
        </motion.div>

        {/* Progress bar */}
        <div className="mt-10 w-full max-w-sm">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="tracking-widest text-slate-500">
              SYSTEM INITIALIZATION
            </span>
            <span className="font-mono text-blue-400">
              {Math.min(99, Math.floor(progress))}%
            </span>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-blue-400 shadow-[0_0_15px_rgba(34,211,238,0.8)]"
              style={{ width: `${Math.min(99, progress)}%` }}
            />
          </div>
        </div>

        {/* System indicators */}
        <div className="mt-10 grid w-full max-w-sm grid-cols-3 gap-3">
          {[
            { label: "GATEWAY", Icon: Network },
            { label: "SECURITY", Icon: ShieldCheck },
            { label: "SYSTEM", Icon: Activity },
          ].map(({ label, Icon }, index) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 + index * 0.2 }}
              className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center"
            >
              <Icon className="mx-auto mb-2 h-4 w-4 text-blue-400" />
              <div className="flex items-center justify-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
                <span className="text-[9px] tracking-widest text-slate-400">
                  {label}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Footer */}
        <motion.p
          animate={{ opacity: [0.35, 0.7, 0.35] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="mt-12 text-[9px] tracking-[0.3em] text-slate-600"
        >
          AGENTLOCK 2.0 · AUTONOMOUS AI SECURITY GATEWAY
        </motion.p>
      </div>
    </main>
  );
}
