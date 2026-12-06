import LiveOperations from "@/components/LiveOperations";
import ScenarioLibrary from "./fixture";

export default function Page() {
  return <LiveOperations page="simulator">
    <details className="rounded-2xl border border-white/10 bg-[#0b1322] p-4">
      <summary className="cursor-pointer text-sm text-slate-300">Offline scenario library ? sample data</summary>
      <ScenarioLibrary />
    </details>
  </LiveOperations>;
}
