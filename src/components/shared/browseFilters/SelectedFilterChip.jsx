import { FiX } from "react-icons/fi";

export default function SelectedFilterChip({
  label,
  onRemove,
  tone = "default",
}) {
  const toneClassName =
    tone === "highlight"
      ? "border-[#f1d29a] bg-[#fff4da] text-[#8b5a12]"
      : "border-[#f0d7c6] bg-[#fff3ec] text-[#6d4a35]";

  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`${label} ×`}
      className={`type-subpara inline-flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-left transition hover:opacity-90 ${toneClassName}`}
    >
      <span className="min-w-0 break-words">{label}</span>
      <FiX className="shrink-0 text-[14px]" />
    </button>
  );
}
