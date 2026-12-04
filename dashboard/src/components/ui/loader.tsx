"use client";

import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoaderProps {
  title?: string;
  subtitle?: string;
  className?: string;
}

export default function Loader({
  title = "INITIALIZING AGENTLOCK...",
  subtitle = "Preparing your secure AI environment",
  className,
}: LoaderProps) {
  return (
    <div className={cn(
      "flex min-h-screen flex-col items-center justify-center gap-8 bg-[#030611] p-8 text-white",
      className
    )}>
      <motion.div
        animate={{ scale: [1, 1.04, 1] }}
        transition={{ duration: 3, repeat: Infinity }}
        className="relative size-40"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 rounded-full"
          style={{
            background: "conic-gradient(from 0deg, transparent, #2563eb, transparent, #2563eb)",
            mask: "radial-gradient(circle, transparent 61%, black 64%, black 67%, transparent 70%)",
            WebkitMask: "radial-gradient(circle, transparent 61%, black 64%, black 67%, transparent 70%)",
          }}
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          className="absolute inset-2 rounded-full"
          style={{
            background: "conic-gradient(from 0deg, transparent, #ef4444, transparent, #ef4444)",
            mask: "radial-gradient(circle, transparent 62%, black 65%, black 69%, transparent 72%)",
            WebkitMask: "radial-gradient(circle, transparent 62%, black 65%, black 69%, transparent 72%)",
          }}
        />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 rounded-full border border-blue-400/20"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            animate={{
              filter: [
                "drop-shadow(0 0 8px rgba(59,130,246,.5))",
                "drop-shadow(0 0 20px rgba(239,68,68,.65))",
                "drop-shadow(0 0 8px rgba(59,130,246,.5))",
              ],
            }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <ShieldCheck className="size-12 text-blue-400" strokeWidth={1.4} />
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1 }}
        className="max-w-sm space-y-3 text-center"
      >
        <h1 className="text-lg font-semibold tracking-[0.18em] text-white">
          {title}
        </h1>
        <p className="text-sm text-slate-400">{subtitle}</p>
        <div className="flex items-center justify-center gap-2 pt-3">
          <span className="size-1.5 animate-pulse rounded-full bg-blue-400" />
          <span className="text-[10px] tracking-[0.25em] text-blue-300">
            SECURE SYSTEM INITIALIZATION
          </span>
          <span className="size-1.5 animate-pulse rounded-full bg-red-500" />
        </div>
      </motion.div>
    </div>
  );
}
