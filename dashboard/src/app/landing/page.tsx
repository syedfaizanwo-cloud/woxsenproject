"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Fingerprint,
  Menu,
  ScanSearch,
  Shield,
  Workflow,
  X,
} from "lucide-react";

const principles = [
  {
    number: "01",
    icon: ScanSearch,
    title: "See the request",
    description:
      "Keep the proposed tool call and its context in view before a decision is made.",
  },
  {
    number: "02",
    icon: Shield,
    title: "Make the call",
    description:
      "Use risk signals and policy checks to guide an allow, block or review outcome.",
  },
  {
    number: "03",
    icon: Fingerprint,
    title: "Keep a record",
    description:
      "Make the reasoning behind an agent action easier to inspect after the fact.",
  },
];

const stages = [
  {
    name: "REQUEST",
    title: "A proposal enters the gateway",
    description:
      "Agent requests arrive as proposals; the gateway evaluates them before any eligible action is dispatched.",
  },
  {
    name: "INSPECT",
    title: "Context and tool details are inspected",
    description:
      "The request, selected tool and relevant context are checked against the gateway's registered controls.",
  },
  {
    name: "ASSESS",
    title: "Risk signals are evaluated",
    description:
      "Deterministic checks and configured analysis contribute evidence for the policy decision.",
  },
  {
    name: "DECIDE",
    title: "Policy returns an outcome",
    description:
      "The gateway records an ALLOW, BLOCK or QUARANTINE outcome. A review decision does not itself execute a tool.",
  },
  {
    name: "RECORD",
    title: "Evidence remains inspectable",
    description:
      "Audit events and supported incident or recovery records are available in the dashboard for follow-up.",
  },
] as const;

const demoSteps = [
  {
    number: "01",
    title: "Open the live overview",
    description:
      "Sign in with your test account to inspect gateway counts and recent audit records returned by the backend.",
    href: "/overview",
    link: "Open overview",
  },
  {
    number: "02",
    title: "Inspect monitoring and threats",
    description:
      "Review persisted decisions and threat categories. The pages show only evidence returned by the gateway.",
    href: "/monitoring",
    link: "Open monitoring",
  },
  {
    number: "03",
    title: "Review quarantined requests",
    description:
      "Authorized reviewers can approve or reject a pending request with a reason. Review records a decision; it does not dispatch the tool.",
    href: "/review",
    link: "Open human review",
  },
  {
    number: "04",
    title: "Run a synthetic comparison",
    description:
      "An administrator can run a fixed fictional scenario against Alpha and the protected Omega gateway, then inspect separate evidence.",
    href: "/arena",
    link: "Open Battle Arena",
  },
  {
    number: "05",
    title: "Read the resulting reports",
    description:
      "Use reports to review available gateway records and measurements. Missing metrics are shown as unavailable, not zero.",
    href: "/reports",
    link: "Open reports",
  },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState(0);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f4f1e9] text-[#171714] selection:bg-[#df3b25] selection:text-white">
      <header className="relative z-20 border-b border-black/10">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12"
        >
          <Link
            href="/landing"
            className="flex items-center gap-3"
            aria-label="AgentLock home"
            onClick={closeMenu}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#df3b25] text-white">
              <Shield size={20} strokeWidth={2.2} />
            </span>
            <span className="text-sm font-black uppercase tracking-[-0.04em]">
              AgentLock<span className="text-[#df3b25]">.</span>
            </span>
          </Link>

          <div className="hidden items-center gap-9 text-[11px] font-semibold uppercase tracking-[0.12em] md:flex">
            <a className="transition hover:text-[#df3b25]" href="#approach">
              Approach
            </a>
            <a className="transition hover:text-[#df3b25]" href="#pipeline">
              Pipeline
            </a>
            <a className="transition hover:text-[#df3b25]" href="#demo-guide">
              Demo guide
            </a>
            <a className="transition hover:text-[#df3b25]" href="#about">
              About
            </a>
          </div>

          <Link
            href="/overview"
            className="hidden items-center gap-2 rounded-full bg-[#171714] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-[#df3b25] sm:inline-flex"
          >
            Open dashboard <ArrowUpRight size={14} />
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/15 md:hidden"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>

        {menuOpen && (
          <div className="absolute inset-x-0 top-full border-b border-black/10 bg-[#f4f1e9] px-5 py-5 shadow-xl md:hidden">
            <div className="mx-auto flex max-w-[1600px] flex-col gap-1">
              {[
                ["Approach", "#approach"],
                ["Pipeline", "#pipeline"],
                ["Demo guide", "#demo-guide"],
                ["About", "#about"],
              ].map(([label, href]) => (
                <a
                  key={label}
                  href={href}
                  onClick={closeMenu}
                  className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-black/[0.04]"
                >
                  {label}
                </a>
              ))}
              <Link
                href="/overview"
                onClick={closeMenu}
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-[#171714] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white"
              >
                Open dashboard <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </header>

      <section className="relative mx-auto grid min-h-[calc(100svh-81px)] max-w-[1600px] items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-12 lg:py-16">
        <div className="relative z-10">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-7 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#df3b25]"
          >
            <span className="h-2 w-2 rounded-full bg-[#df3b25]" />
            Security for the agent era
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="max-w-4xl text-[clamp(3.6rem,10vw,8.75rem)] font-black uppercase leading-[0.79] tracking-[-0.085em]"
          >
            Let agents
            <br />
            move.
            <br />
            <span className="text-[#df3b25]">With limits.</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22 }}
            className="mt-9 flex max-w-xl flex-col gap-7 sm:flex-row sm:items-end sm:justify-between"
          >
            <p className="max-w-sm text-sm leading-6 text-black/65 sm:text-base">
              AgentLock is a security gateway for inspecting AI agent
              tool requests, applying policy and keeping decisions visible.
            </p>
            <a
              href="#approach"
              className="inline-flex shrink-0 items-center gap-3 text-[10px] font-bold uppercase tracking-[0.13em] hover:text-[#df3b25]"
            >
              See the approach
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/20">
                <ArrowDown size={15} />
              </span>
            </a>
          </motion.div>

          <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-black/15 pt-5 text-[9px] font-semibold uppercase tracking-[0.12em] text-black/45">
            <span className="inline-flex items-center gap-2">
              <Check size={12} className="text-[#df3b25]" />
              Inspect before action
            </span>
            <span className="inline-flex items-center gap-2">
              <Check size={12} className="text-[#df3b25]" />
              Policy-led decisions
            </span>
            <span className="inline-flex items-center gap-2">
              <Check size={12} className="text-[#df3b25]" />
              Human review
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, rotate: 2 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.8, delay: 0.12 }}
          className="relative mx-auto aspect-[0.91] w-full max-w-[620px] overflow-hidden rounded-[2rem] bg-[#191a18] p-5 text-white sm:p-8 lg:aspect-[0.88]"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.09) 1px, transparent 1px)",
              backgroundSize: "42px 42px",
              maskImage:
                "linear-gradient(to bottom right, black, transparent 82%)",
            }}
          />
          <div className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-[#df3b25]/35 blur-[90px]" />
          <div className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-[#b62819]/25 blur-[90px]" />

          <div className="relative flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.17em] text-white/55">
            <span>AgentLock / Field notes</span>
            <span>01 — 05</span>
          </div>

          <div className="absolute inset-x-5 top-[17%] flex items-center justify-center sm:inset-x-8">
            <svg
              viewBox="0 0 520 520"
              fill="none"
              className="w-full max-w-[500px]"
              role="img"
              aria-label="Abstract orbital security illustration"
            >
              <circle cx="260" cy="260" r="220" stroke="white" strokeOpacity=".12" />
              <circle cx="260" cy="260" r="174" stroke="white" strokeOpacity=".18" strokeDasharray="3 8" />
              <circle cx="260" cy="260" r="128" stroke="#df3b25" strokeOpacity=".8" strokeWidth="2" />
              <circle cx="260" cy="260" r="82" fill="#df3b25" />
              <circle cx="260" cy="260" r="54" fill="#191a18" />
              <path d="M260 34v74M260 412v74M34 260h74M412 260h74" stroke="white" strokeOpacity=".5" />
              <path d="M260 132v74M260 314v74M132 260h74M314 260h74" stroke="#df3b25" strokeWidth="2" />
              <path d="m260 206 54 54-54 54-54-54 54-54Z" stroke="white" strokeOpacity=".75" />
              <circle cx="399" cy="162" r="9" fill="#f3eee5" />
              <circle cx="117" cy="351" r="6" fill="#df3b25" />
              <circle cx="369" cy="380" r="5" fill="#df3b25" />
            </svg>
          </div>

          <div className="absolute bottom-5 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-8">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
                Illustrative request flow
              </span>
              <span className="rounded-full border border-[#df3b25]/45 bg-[#df3b25]/15 px-3 py-1.5 text-[8px] font-bold uppercase tracking-wider text-[#ff9586]">
                Observe · Evaluate · Decide
              </span>
            </div>
            <div className="h-px bg-white/15">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "72%" }}
                transition={{ duration: 1.4, delay: 0.7 }}
                className="h-px bg-[#df3b25]"
              />
            </div>
            <div className="mt-3 flex justify-between text-[8px] font-semibold uppercase tracking-[0.15em] text-white/40">
              <span>Request received</span>
              <span>Policy check</span>
              <span>Decision recorded</span>
            </div>
          </div>
        </motion.div>
      </section>

      <div className="overflow-hidden border-y border-black/10 bg-[#df3b25] py-3 text-white">
        <div className="landing-marquee flex min-w-max gap-8 whitespace-nowrap text-[10px] font-black uppercase tracking-[0.2em]">
          {Array.from({ length: 4 }, (_, index) => (
            <span key={index} className="flex items-center gap-8">
              Guard the action <span aria-hidden="true">✳</span> Keep context
              <span aria-hidden="true">✳</span> Make policy visible
              <span aria-hidden="true">✳</span> Guard the action
              <span aria-hidden="true">✳</span>
            </span>
          ))}
        </div>
      </div>

      <section
        id="approach"
        className="mx-auto max-w-[1600px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
      >
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#df3b25]">
              A clearer way to govern
            </p>
            <h2 className="max-w-md text-4xl font-black uppercase leading-[0.9] tracking-[-0.07em] sm:text-6xl">
              Speed needs
              <br />
              <span className="text-[#df3b25]">guardrails.</span>
            </h2>
          </div>
          <div className="grid gap-0 border-t border-black/15 sm:grid-cols-3 sm:border-t-0">
            {principles.map((principle) => {
              const Icon = principle.icon;
              return (
                <article
                  key={principle.number}
                  className="border-b border-black/15 py-6 sm:border-l sm:border-t sm:px-5 sm:py-5 lg:px-6"
                >
                  <div className="mb-10 flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-widest text-[#df3b25]">
                      {principle.number}
                    </span>
                    <Icon size={18} strokeWidth={1.7} />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight">
                    {principle.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-black/60">
                    {principle.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="pipeline"
        className="bg-[#1a1b19] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-24"
      >
        <div className="mx-auto max-w-[1456px]">
          <div className="flex flex-col justify-between gap-6 border-b border-white/15 pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#ff806d]">
                The route to a decision
              </p>
              <h2 className="text-4xl font-black uppercase leading-none tracking-[-0.07em] sm:text-6xl">
                One request.
                <br className="sm:hidden" /> A visible path.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-white/55">
              Explore each stage of the live gateway flow. The dashboard uses
              backend responses; this diagram explains the path at a glance.
            </p>
          </div>

          <div
            className="mt-10 grid grid-cols-2 gap-px bg-white/15 sm:grid-cols-5"
            role="group"
            aria-label="Interactive AgentLock architecture stages"
          >
            {stages.map((stage, index) => (
              <button
                type="button"
                key={stage.name}
                aria-pressed={selectedStage === index}
                onClick={() => setSelectedStage(index)}
                className={`group min-h-32 bg-[#1a1b19] p-4 text-left transition hover:bg-[#242522] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ff806d] sm:min-h-40 sm:p-5 ${
                  selectedStage === index ? "bg-[#292a26]" : ""
                }`}
              >
                <div className="mb-9 flex items-center justify-between text-[9px] font-bold tracking-[0.15em] text-white/35">
                  <span>STEP 0{index + 1}</span>
                  {index < stages.length - 1 && (
                    <ArrowRight size={13} className="text-[#df3b25]" />
                  )}
                </div>
                <p className="text-base font-black uppercase tracking-tight sm:text-lg">
                  {stage.name}
                </p>
              </button>
            ))}
          </div>

          <div
            className="mt-5 min-h-28 border-l-2 border-[#df3b25] bg-white/[0.04] px-5 py-5 sm:px-7"
            aria-live="polite"
          >
            <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#ff806d]">
              Step 0{selectedStage + 1} / {stages.length}
            </p>
            <h3 className="mt-2 text-lg font-bold tracking-tight sm:text-xl">
              {stages[selectedStage].title}
            </h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/60">
              {stages[selectedStage].description}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-5">
            <span className="inline-flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.13em] text-white/45">
              <Workflow size={14} className="text-[#ff806d]" />
              Illustrative flow; decisions and evidence come from the gateway
            </span>
            <Link
              href="/arena"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] transition hover:border-[#df3b25] hover:bg-[#df3b25]"
            >
              Open Battle Arena <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section
        id="demo-guide"
        className="mx-auto max-w-[1600px] scroll-mt-8 px-5 py-16 sm:px-8 lg:px-12 lg:py-24"
      >
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#df3b25]">
              A guided walkthrough
            </p>
            <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-[-0.07em] sm:text-6xl">
              The AgentLock
              <br /> demo guide.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-6 text-black/60">
              Follow real backend evidence through the dashboard. Review access
              and the synthetic comparison may require an administrator account.
            </p>
            <Link
              href="/overview"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#171714] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-[#df3b25]"
            >
              Start the walkthrough <ArrowUpRight size={14} />
            </Link>
          </div>

          <ol className="divide-y divide-black/15 border-y border-black/15">
            {demoSteps.map((step) => (
              <li
                key={step.number}
                className="grid gap-4 py-6 sm:grid-cols-[3rem_1fr_auto] sm:items-start sm:gap-6 sm:py-7"
              >
                <span className="text-[10px] font-bold tracking-[0.16em] text-[#df3b25]">
                  {step.number}
                </span>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">{step.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-black/60">
                    {step.description}
                  </p>
                </div>
                <Link
                  href={step.href}
                  className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] transition hover:text-[#df3b25] sm:mt-1"
                >
                  {step.link} <ArrowUpRight size={13} />
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-7 border-l-2 border-[#df3b25] pl-4 text-xs leading-6 text-black/55">
          Keep Battle Arena scenarios fictional. Do not enter customer data,
          real credentials, or instructions for real external tools.
        </p>
      </section>

      <section
        id="about"
        className="mx-auto flex max-w-[1600px] flex-col gap-8 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12"
      >
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-black/45">
            AgentLock / Security for AI agents
          </p>
          <p className="mt-2 max-w-xl text-xs leading-5 text-black/55">
            This overview explains the architecture. Sign in to inspect live
            gateway data, review decisions and run the synthetic comparison.
          </p>
        </div>
        <Link
          href="/overview"
          className="group inline-flex items-center gap-3 self-start rounded-full bg-[#df3b25] px-6 py-4 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-[#171714] md:self-auto"
        >
          Enter AgentLock dashboard
          <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </section>

      <footer className="flex flex-col justify-between gap-2 border-t border-black/10 px-5 py-5 text-[9px] font-semibold uppercase tracking-[0.13em] text-black/40 sm:flex-row sm:px-8 lg:px-12">
        <span>AgentLock © 2026</span>
        <span>Built for safer agent actions</span>
      </footer>

      <style jsx global>{`
        @keyframes landing-marquee {
          to {
            transform: translateX(-50%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .landing-marquee {
            animation: landing-marquee 28s linear infinite;
          }

          .landing-marquee:hover {
            animation-play-state: paused;
          }

          @media (prefers-reduced-motion: reduce) {
            .landing-marquee {
            animation: none;
          }
          }
        }
      `}</style>
    </main>
  );
}
