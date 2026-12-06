"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);

    sessionStorage.setItem("agentlock-demo-auth", "true");

    setTimeout(() => {
      router.push("/overview");
    }, 3000);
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
            title="OPENING DEMO"
            subtitle="Preparing the local AgentLock dashboard..."
          />
        </motion.div>
      ) : (
        <motion.main
          key="login"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101210] px-5 py-10"
        >
          <div className="relative z-10 w-full max-w-md">
            <motion.div
              initial={{ y: -15, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6 }}
              className="mb-9 text-center"
            >
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#181a18]">
                <ShieldCheck className="h-7 w-7 text-[#ef6652]" />
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white">
                AgentLock<span className="text-[#ef6652]">.</span>
              </h1>

              <p className="mt-2 text-[10px] font-bold tracking-[0.3em] text-slate-500">
                AUTONOMOUS AI SECURITY GATEWAY 2.0
              </p>
            </motion.div>

            <motion.section
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="rounded-[14px] border border-white/[0.10] bg-[#181a18] p-7 sm:p-9"
            >
              <div className="mb-8">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ef6652]" />
                  <span className="text-[11px] font-semibold tracking-wide text-[#ef806f]">
                    OFFLINE DEMO ACCESS
                  </span>
                </div>

                <h2 className="text-2xl font-semibold text-white">
                  Open the dashboard preview
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Enter any email and password to open this local preview. No
                  credentials are sent or checked.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-300">
                    Email Address
                  </label>

                  <div className="flex items-center rounded-lg border border-white/10 bg-[#141614] px-4 transition-colors focus-within:border-[#ef6652]/60">
                    <Mail className="h-4 w-4 shrink-0 text-slate-500" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="admin@agentlock.ai"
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

                  <div className="flex items-center rounded-lg border border-white/10 bg-[#141614] px-4 transition-colors focus-within:border-[#ef6652]/60">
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
                  className="group flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#ef6652] text-sm font-semibold text-white transition-colors hover:bg-[#ff806b]"
                >
                  CONTINUE TO DEMO
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </form>

              <div className="mt-7 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5">
                <ShieldAlert className="h-3.5 w-3.5 text-slate-500" />
                <p className="text-[10px] tracking-wide text-slate-500">
                  OFFLINE DEMO · NO GATEWAY CONNECTION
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
