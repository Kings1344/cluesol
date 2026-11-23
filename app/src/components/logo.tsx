export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="1" y="1" width="22" height="22" rx="6" stroke="#10b981" strokeWidth="1.6" />
        <path d="M6 15.5l4-4 3 3 5-6" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 18.5h14" stroke="#10b981" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.2" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight text-ink-100">Cluesol</span>
    </span>
  );
}
