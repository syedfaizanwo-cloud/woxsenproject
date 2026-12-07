import { Info } from "lucide-react";

export default function InfoButton({
  description,
  title,
  detail,
}: {
  description?: string;
  title?: string;
  detail?: string;
}) {
  const tooltip =
    description ||
    (title && detail ? `${title}: ${detail}` : "More information");

  return (
    <button
      type="button"
      title={tooltip}
      aria-label={`More information: ${tooltip}`}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-slate-400 transition hover:border-sky-300/30 hover:text-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
    >
      <Info size={14} aria-hidden="true" />
    </button>
  );
}
