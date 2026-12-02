export function TicketLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="2" y="3" width="17" height="19" rx="2" fill="#fbf6dc" transform="rotate(-6 10 12)" />
        <path d="M6 9h8M6 12.5h6M6 16h7" stroke="#2f4bb8" strokeWidth="1.4" strokeLinecap="round" transform="rotate(-6 10 12)" />
        <circle cx="17" cy="16.5" r="5.2" fill="none" stroke="#d7263d" strokeWidth="2" />
        <path d="M14.4 16.5l1.8 1.8 3.2-3.6" stroke="#d7263d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[17px] font-extrabold tracking-tight text-ink-100 condensed">Cluesol</span>
    </span>
  );
}
