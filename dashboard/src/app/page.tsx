"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldCheck,
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import Loader from "@/components/ui/loader";
import { login } from "@/lib/session";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);

    try {
      await login(email.trim(), password);
      setPassword("");
      window.location.replace("/overview");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to sign in.");
      setLoading(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {loading ? (
        <motion.div
          key="loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <Loader
            title="SIGNING IN"
            subtitle="Establishing your secure AgentLock session..."
          />
        </motion.div>
      ) : (
        <motion.main
          key="login"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080c14] px-5 py-10"
        >
          <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/[0.09] blur-[120px]" />
          <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-red-600/[0.07] blur-[120px]" />

          <Link href="/landing" className="absolute left-5 top-4 z-20 text-sm text-slate-300 underline-offset-4 hover:underline">
            Project overview
          </Link>
          <div className="relative z-10 w-full max-w-md">
            <motion.div
              initial={{ y: -15, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6 }}
              className="mb-9 text-center"
            >
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 shadow-lg shadow-blue-500/10">
                <ShieldCheck className="h-9 w-9 text-blue-400" />
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white">
                AgentLock<span className="text-blue-400">.</span>
              </h1>

              <p className="mt-2 text-[10px] font-bold tracking-[0.3em] text-slate-500">
                AUTONOMOUS AI SECURITY GATEWAY 2.0
              </p>
            </motion.div>

            <motion.section
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="rounded-2xl border border-white/[0.09] bg-[#0d1423]/90 p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9"
            >
              <div className="mb-8">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
                  <span className="text-[10px] font-bold tracking-[0.2em] text-green-400">
                    SECURE ACCESS PORTAL
                  </span>
                </div>

                <h2 className="text-2xl font-semibold text-white">
                  Welcome back
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Authenticate to access your AI security command center.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-300">
                    Email Address
                  </label>

                  <div className="flex items-center rounded-xl border border-white/10 bg-[#080e1a] px-4 transition-colors focus-within:border-blue-500/60">
                    <Mail className="h-4 w-4 shrink-0 text-slate-500" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12 w-full bg-transparent px-3 text-sm text-white outline-none placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-300">
                    Password
                  </label>

                  <div className="flex items-center rounded-xl border border-white/10 bg-[#080e1a] px-4 transition-colors focus-within:border-blue-500/60">
                    <LockKeyhole className="h-4 w-4 shrink-0 text-slate-500" />
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 w-full bg-transparent px-3 text-sm text-white outline-none placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-500 transition hover:text-white"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:from-blue-500 hover:to-blue-400 hover:shadow-blue-500/30"
                >
                  CONFIRM & ACCESS SYSTEM
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </form>

              <div className="mt-7 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5">
                <ShieldAlert className="h-3.5 w-3.5 text-slate-500" />
                <p className="text-[10px] tracking-wide text-slate-500">
                  PROTECTED ENVIRONMENT · AGENTLOCK SECURITY
                </p>
              </div>
            </motion.section>

            <p className="mt-7 text-center text-[10px] tracking-wider text-slate-600">
              AGENTLOCK 2.0 © 2026 · AUTONOMOUS AI SECURITY PLATFORM
            </p>
          </div>
        </motion.main>
      )}
    </AnimatePresence>
  );
}
