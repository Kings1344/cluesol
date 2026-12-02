export function Logo({ className = "", compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#0f2a20" stroke="#10b981" strokeWidth="1.2" />
        <path d="M6 15.5l3.5-3.5 2.5 2.5L17.5 9" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.5 18.5h13" stroke="#10b981" strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
      </svg>
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-ink-100">Cluesol</span>}
    </span>
  );
}
