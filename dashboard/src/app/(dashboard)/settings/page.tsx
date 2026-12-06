"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  ShieldCheck,
  Server,
  SlidersHorizontal,
  Bell,
  Save,
  Activity,
  LockKeyhole,
  AlertTriangle,
  CheckCircle2,
  Radio,
  Sun,
  Moon,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useTheme } from "@/components/ThemeProvider";

function readAlarmPreferences() {
  const defaults = { enabled: true, url: "", volume: 90, message: "" };
  if (typeof window === "undefined") return defaults;
  try {
    const stored = localStorage.getItem("agentlock-alarm-settings");
    if (!stored) return defaults;
    const preferences = JSON.parse(stored);
    return {
      enabled: typeof preferences.enabled === "boolean" ? preferences.enabled : defaults.enabled,
      url: typeof preferences.url === "string" ? preferences.url : defaults.url,
      volume: Number.isFinite(preferences.volume)
        ? Math.max(0, Math.min(100, preferences.volume))
        : defaults.volume,
      message: "",
    };
  } catch {
    return { ...defaults, message: "Could not load saved alarm preferences." };
  }
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [readiness, setReadiness] = useState<{ status: string; checks?: Record<string, boolean> }>();
  useEffect(() => {
    let active = true;
    api.get<{ status: string; checks: Record<string, boolean> }>("/ready", 8500).then((result) => {
      if (active) setReadiness(result);
    }).catch((failure) => {
      if (!active) return;
      const body = failure instanceof ApiError ? failure.data : undefined;
      if (body && typeof body === "object" && "checks" in body) {
        setReadiness({ status: "degraded", checks: body.checks as Record<string, boolean> });
      } else {
        setReadiness({ status: "unavailable" });
      }
    });
    return () => { active = false; };
  }, []);
  const [mode, setMode] = useState("DEMO");
  const [approval, setApproval] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [threshold, setThreshold] = useState(75);
  const [saved, setSaved] = useState(false);

  const [initialAlarm] = useState(readAlarmPreferences);
  const [alarmEnabled, setAlarmEnabled] = useState(initialAlarm.enabled);
  const [alarmUrl, setAlarmUrl] = useState(initialAlarm.url);
  const [alarmVolume, setAlarmVolume] = useState(initialAlarm.volume);
  const [alarmMessage, setAlarmMessage] = useState(initialAlarm.message);
  const [alarmSaved, setAlarmSaved] = useState(false);

  const sliderProgress = ((threshold - 50) / 50) * 100;

  function saveSettings() {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  function saveAlarmSettings() {
    try {
      const cleanUrl = alarmUrl.trim();

      if (cleanUrl) {
        const parsed = new URL(cleanUrl);

        if (
          !["http:", "https:"].includes(parsed.protocol) ||
          !parsed.pathname.toLowerCase().endsWith(".mp3")
        ) {
          setAlarmMessage("Enter a direct HTTP or HTTPS MP3 file URL.");
          return;
        }
      }

      localStorage.setItem(
        "agentlock-alarm-settings",
        JSON.stringify({
          enabled: alarmEnabled,
          url: cleanUrl,
          volume: alarmVolume,
        })
      );

      setAlarmUrl(cleanUrl);
      setAlarmSaved(true);
      setAlarmMessage("Alarm preferences saved successfully.");

      window.setTimeout(() => setAlarmSaved(false), 3000);
    } catch {
      setAlarmMessage("Could not save alarm settings.");
    }
  }

  async function testAlarm() {
    const cleanUrl = alarmUrl.trim();

    if (!cleanUrl) {
      setAlarmMessage("Paste an MP3 URL before testing.");
      return;
    }

    try {
      const parsed = new URL(cleanUrl);

      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        !parsed.pathname.toLowerCase().endsWith(".mp3")
      ) {
        setAlarmMessage("Please provide a direct MP3 file URL.");
        return;
      }

      const audio = new Audio(parsed.href);
      audio.volume = alarmVolume / 100;
      audio.preload = "auto";

      audio.onerror = () => {
        setAlarmMessage("Audio could not be loaded. Check the MP3 URL.");
      };

      await audio.play();
      setAlarmMessage("Playing your selected security alarm.");
    } catch {
      setAlarmMessage("Playback failed. Check the MP3 link and try again.");
    }
  }
  const glass =
    "rounded-3xl border border-white/[0.13] bg-slate-950/25 backdrop-blur-[30px] backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_15px_40px_rgba(0,0,0,0.2)]";

  return (
    <div className="dashboard-page dashboard-polish relative isolate overflow-hidden text-slate-100">
      {/* AMBIENT LIGHT */}
      <div className="pointer-events-none absolute -top-32 right-0 -z-10 h-96 w-96 rounded-full bg-sky-500/[0.10] blur-[120px]" />
      <div className="pointer-events-none absolute left-0 top-[45%] -z-10 h-80 w-80 rounded-full bg-violet-500/[0.08] blur-[120px]" />

      {/* HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold tracking-[0.25em] text-sky-300">
            <Settings size={13} />
            CONTROL CENTER
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            System Settings
          </h1>

          <p className="mt-2 max-w-xl text-sm text-slate-300">
            View gateway readiness and configure browser preferences.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/[0.07] px-4 py-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
          <span className="text-[10px] font-bold tracking-wider text-amber-200">
            DEMO ENVIRONMENT
          </span>
        </div>
      </header>

      {/* STATUS CARDS */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between">
            <div className="rounded-xl border border-rose-300/15 bg-rose-400/[0.08] p-3 text-rose-300">
              <Server size={21} />
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${readiness?.status === "ready" ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}>
              {readiness?.status ?? "checking"}
            </span>
          </div>
          <p className="mt-5 text-xs text-slate-300">Gateway Connection</p>
          <p className="mt-1 text-xl font-semibold">
            {readiness?.status === "ready" ? "Ready" : readiness ? "Readiness check failed" : "Checking gateway"}
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            {readiness?.checks ? Object.entries(readiness.checks).map(([name, ok]) => `${name}: ${ok ? "ready" : "unavailable"}`).join(" ? ") : "Dependency checks appear here when available."}
          </p>
        </div>

        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between">
            <div className="rounded-xl border border-sky-300/15 bg-sky-400/[0.08] p-3 text-sky-300">
              <ShieldCheck size={21} />
            </div>
            <span className="rounded-full bg-sky-400/10 px-3 py-1 text-[9px] font-bold text-sky-300">
              UI READY
            </span>
          </div>
          <p className="mt-5 text-xs text-slate-300">Security Interface</p>
          <p className="mt-1 text-xl font-bold text-sky-200">
            Policy enforced by gateway
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            OPA and authorization rules are managed on the server.
          </p>
        </div>

        <div className={`${glass} p-5 sm:col-span-2 xl:col-span-1`}>
          <div className="flex items-center justify-between">
            <div className="rounded-xl border border-violet-300/15 bg-violet-400/[0.08] p-3 text-violet-300">
              <Activity size={21} />
            </div>
            <span className="rounded-full bg-violet-400/10 px-3 py-1 text-[9px] font-bold text-violet-300">
              LOCAL
            </span>
          </div>
          <p className="mt-5 text-xs text-slate-300">Configuration</p>
          <p className="mt-1 text-xl font-bold">Browser preferences</p>
          <p className="mt-2 text-[11px] text-slate-400">
            Current browser session settings
          </p>
        </div>
      </section>

      {/* APPEARANCE */}
      <section
        className="mt-6 rounded-3xl border p-5 backdrop-blur-xl sm:p-7"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
          color: "var(--foreground)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="rounded-xl border p-3"
            style={{
              color: "var(--accent)",
              borderColor: "var(--border)",
              backgroundColor: "color-mix(in srgb, var(--accent) 10%, transparent)",
            }}
          >
            <SlidersHorizontal size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold">Appearance</h2>
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
              Choose the visual theme for your AgentLock dashboard.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-label="Light theme"
            onClick={() => setTheme("light")}
            aria-pressed={theme === "light"}
            className="rounded-2xl border p-4 text-left transition"
            style={{
              borderColor: theme === "light" ? "var(--accent)" : "var(--border)",
              backgroundColor: theme === "light"
                ? "color-mix(in srgb, var(--accent) 10%, var(--surface))"
                : "var(--background)",
              color: "var(--foreground)",
            }}
          >
            <span className="flex items-center gap-2 text-sm font-semibold"><Sun size={16} aria-hidden="true" /> Light theme</span>
            <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>
              Warm ivory, beige and Rosso accents.
            </span>
            {theme === "light" && (
              <span className="mt-3 block text-[10px] font-bold" style={{ color: "var(--accent)" }}>
                Active theme
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Dark theme"
            onClick={() => setTheme("dark")}
            aria-pressed={theme === "dark"}
            className="rounded-2xl border p-4 text-left transition"
            style={{
              borderColor: theme === "dark" ? "var(--accent)" : "var(--border)",
              backgroundColor: theme === "dark"
                ? "color-mix(in srgb, var(--accent) 10%, var(--surface))"
                : "var(--background)",
              color: "var(--foreground)",
            }}
          >
            <span className="flex items-center gap-2 text-sm font-semibold"><Moon size={16} aria-hidden="true" /> Dark theme</span>
            <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>
              Deep navy, charcoal and electric accents.
            </span>
            {theme === "dark" && (
              <span className="mt-3 block text-[10px] font-bold" style={{ color: "var(--accent)" }}>
                Active theme
              </span>
            )}
          </button>
        </div>
      </section>
      {/* CONFIGURATION PANELS */}
      <section className="mt-6 grid gap-5 xl:grid-cols-2">
        {/* GATEWAY */}
        <div className={`${glass} p-5 sm:p-7`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-sky-300/15 bg-sky-400/[0.08] p-3 text-sky-300">
              <Server size={19} />
            </div>
            <div>
              <h2 className="text-base font-bold">Local policy preview</h2>
              <p className="mt-1 text-xs text-slate-400">
                Preview settings are local. This panel cannot change OPA, review requirements or risk thresholds.
              </p>
            </div>
          </div>

          <div className="mt-7">
            <label className="text-xs font-semibold text-slate-200">
              Operating Mode
            </label>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                onClick={() => setMode("DEMO")}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === "DEMO"
                    ? "border-sky-300/40 bg-sky-400/[0.10] text-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "border-white/[0.10] bg-white/[0.02] text-slate-400 hover:bg-white/[0.05]"
                }`}
              >
                <Activity size={18} />
                <p className="mt-3 text-sm font-bold">Demo Mode</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Simulated environment
                </p>
              </button>

              <button
                disabled
                aria-disabled="true"
                title="Live Mode requires a connected FastAPI gateway"
                className="cursor-not-allowed rounded-xl border border-white/[0.08] bg-slate-950/20 p-4 text-left opacity-50"
              >
                <Radio size={18} className="text-slate-500" />
                <p className="mt-3 text-sm font-bold">Live Mode</p>
                <p className="mt-1 text-[10px] text-rose-300">
                  Unavailable · Gateway Offline
                </p>
              </button>
            </div>

            {mode === "LIVE" && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/20 bg-amber-400/[0.06] p-3 text-[11px] leading-5 text-amber-200">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                Live mode is selected as a preference only. The gateway is
                not connected, and real protection is not active.
              </div>
            )}

            {mode === "DEMO" && (
              <p className="mt-3 text-[11px] text-slate-400">
                Demo mode uses simulated frontend data. No real gateway
                requests are processed.
              </p>
            )}
          </div>

          <div className="mt-7 border-t border-white/[0.08] pt-6">
            <label className="text-xs font-semibold text-slate-200">
              Gateway API Endpoint
            </label>

            <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/[0.10] bg-slate-950/40 px-4 py-3">
              <LockKeyhole size={15} className="shrink-0 text-slate-400" />
              <input
                readOnly
                value="http://localhost:8000"
                className="min-w-0 flex-1 bg-transparent text-xs text-slate-300 outline-none"
              />
              <span className="text-[9px] font-bold text-rose-300">
                {readiness?.status ?? "checking"}
              </span>
            </div>

            <p className="mt-2 text-[10px] text-slate-400">
              Displayed development endpoint. Connection has not been verified.
            </p>
          </div>
        </div>

        {/* SECURITY POLICIES */}
        <div className={`${glass} p-5 sm:p-7`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-violet-300/15 bg-violet-400/[0.08] p-3 text-violet-300">
              <SlidersHorizontal size={19} />
            </div>
            <div>
              <h2 className="text-base font-bold">Security Policies</h2>
              <p className="mt-1 text-xs text-slate-400">
                Adjust local demo policy preferences
              </p>
            </div>
          </div>

          {/* RISK SLIDER */}
          <div className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-slate-200">
                High-Risk Threshold
              </label>
              <span className="text-2xl font-bold text-rose-300">
                {threshold}
                <span className="text-xs text-slate-400"> / 100</span>
              </span>
            </div>

            <input
              type="range"
              min="50"
              max="100"
              value={threshold}
              onChange={(event) => setThreshold(Number(event.target.value))}
              aria-label="High-risk threshold"
              className="mt-6 h-2 w-full cursor-pointer appearance-none rounded-full accent-sky-400"
              style={{
                background: `linear-gradient(to right, #38bdf8 0%, #818cf8 ${sliderProgress}%, rgba(255,255,255,0.12) ${sliderProgress}%, rgba(255,255,255,0.12) 100%)`,
              }}
            />

            <div className="mt-3 flex justify-between text-[10px] text-slate-300">
              <span>50 · More sensitive</span>
              <span>100 · Less sensitive</span>
            </div>

            <p className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-[11px] leading-5 text-slate-300">
              Higher thresholds require a higher risk score before an action
              is classified as high risk. This setting currently affects only
              the frontend demo configuration.
            </p>
          </div>

          {/* APPROVAL TOGGLE */}
          <div className="mt-7 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
            <div>
              <p className="text-xs font-semibold text-slate-200">
                Human Approval Required
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Require review for flagged actions.
              </p>
            </div>

            <button
              onClick={() => setApproval(!approval)}
              aria-label="Toggle human approval"
              aria-pressed={approval}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                approval ? "bg-sky-500" : "bg-slate-600"
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                  approval ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          {/* NOTIFICATIONS TOGGLE */}
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-400/[0.08] p-2.5 text-amber-300">
                <Bell size={17} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-200">
                  Security Notifications
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Enable security event alerts.
                </p>
              </div>
            </div>

            <button
              onClick={() => setNotifications(!notifications)}
              aria-label="Toggle notifications"
              aria-pressed={notifications}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                notifications ? "bg-sky-500" : "bg-slate-600"
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                  notifications ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* CUSTOM SECURITY ALARM */}
      <section className={`${glass} mt-6 p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-rose-300/20 bg-rose-400/[0.08] p-3 text-rose-300">
              <Bell size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold">Threat Detection Alarm</h2>
              <p className="mt-1 text-xs text-slate-400">
                Configure automatic audio alerts when threats are detected.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAlarmEnabled(!alarmEnabled)}
            aria-pressed={alarmEnabled}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-bold transition ${
              alarmEnabled
                ? "border-emerald-300/25 bg-emerald-400/10 text-emerald-200"
                : "border-white/10 bg-white/[0.03] text-slate-400"
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${
              alarmEnabled ? "bg-emerald-400" : "bg-slate-500"
            }`} />
            ALARM {alarmEnabled ? "ON" : "OFF"}
          </button>
        </div>

        <div className="mt-7">
          <label htmlFor="alarm-mp3-url" className="text-xs font-semibold text-slate-200">
            MP3 FILE LINK (DIRECT URL)
          </label>

          <input
            id="alarm-mp3-url"
            type="url"
            value={alarmUrl}
            onChange={(event) => setAlarmUrl(event.target.value)}
            placeholder="Paste your MP3 link here..."
            className="mt-3 w-full rounded-xl border border-white/[0.12] bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-400/50"
          />

          <p className="mt-2 text-[10px] leading-5 text-slate-400">
            Use a direct, publicly accessible MP3 file URL. YouTube and ordinary webpage links are not supported.
          </p>
        </div>

        <div className="mt-7">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="alarm-volume" className="text-xs font-semibold text-slate-200">
              Alarm Volume
            </label>
            <span className="text-lg font-bold text-sky-300">
              {alarmVolume}%
            </span>
          </div>

          <input
            id="alarm-volume"
            type="range"
            min="0"
            max="100"
            value={alarmVolume}
            onChange={(event) => setAlarmVolume(Number(event.target.value))}
            className="mt-4 w-full cursor-pointer accent-sky-400"
          />

          <div className="flex justify-between text-[10px] text-slate-400">
            <span>Silent</span>
            <span>Maximum volume</span>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={testAlarm}
            className="flex items-center gap-2 rounded-xl border border-sky-300/25 bg-sky-400/10 px-5 py-3 text-xs font-bold text-sky-200 transition hover:bg-sky-400/20"
          >
            <Activity size={15} />
            TEST SOUND
          </button>

          <button
            type="button"
            onClick={saveAlarmSettings}
            className="flex items-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-5 py-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20"
          >
            <Save size={15} />
            SAVE ALARM SETTINGS
          </button>
        </div>

        {alarmMessage && (
          <p role="status" className="mt-4 text-xs text-sky-200">
            {alarmMessage}
          </p>
        )}

        {alarmSaved && (
          <p className="mt-2 text-xs text-emerald-300">
            Your alarm configuration is saved in this browser.
          </p>
        )}

        <p className="mt-5 border-t border-white/[0.08] pt-4 text-[10px] leading-5 text-slate-400">
          Test sound plays this browser preference. Live decisions do not trigger automatic audio.
        </p>
      </section>
      {/* CONFIGURATION SUMMARY */}
      <section className={`${glass} mt-6 p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-sky-300" />
              <h2 className="text-base font-bold">
                Configuration Summary
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Review your current local preferences.
            </p>
          </div>

          <span className="rounded-full border border-sky-300/15 bg-sky-400/[0.06] px-3 py-1.5 text-[9px] font-bold tracking-wider text-sky-200">
            LOCAL CONFIGURATION
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Operating Mode", value: mode },
            { label: "Risk Threshold", value: `${threshold}/100` },
            { label: "Human Approval", value: approval ? "Enabled" : "Disabled" },
            { label: "Notifications", value: notifications ? "Enabled" : "Disabled" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/[0.09] bg-slate-950/30 p-4"
            >
              <p className="text-[10px] text-slate-400">{item.label}</p>
              <p className="mt-2 text-sm font-bold text-slate-100">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            onClick={saveSettings}
            className="flex items-center gap-2 rounded-xl border border-sky-300/30 bg-sky-500/20 px-5 py-3 text-xs font-bold text-sky-100 shadow-lg shadow-sky-950/20 transition hover:bg-sky-500/30"
          >
            <Save size={15} />
            Mark preview reviewed
          </button>

          {saved && (
            <p className="flex items-center gap-2 text-xs text-emerald-300">
              <CheckCircle2 size={15} />
              Local preview reviewed. Gateway policy remains enforced by the server.
            </p>
          )}
        </div>
      </section>

      {/* FOOTER NOTICE */}
      <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] py-5 text-[10px] text-slate-400">
        <span>AGENTLOCK 2.0 · SECURITY CONFIGURATION</span>
        <span className="flex items-center gap-2">
          <LockKeyhole size={12} />
          FRONTEND ONLY · BACKEND INTEGRATION PENDING
        </span>
      </footer>
    </div>
  );
}




