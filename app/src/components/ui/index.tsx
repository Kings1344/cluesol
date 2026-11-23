import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" && "bg-emerald-500 text-[#04120c] hover:bg-emerald-400",
        variant === "secondary" && "bg-ink-700 text-ink-100 hover:bg-ink-600",
        variant === "outline" && "border border-ink-600 text-ink-100 hover:border-ink-400 hover:bg-ink-800",
        variant === "ghost" && "text-ink-300 hover:bg-ink-800 hover:text-ink-100",
        variant === "danger" && "bg-loss/90 text-white hover:bg-loss",
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-ink-700 bg-ink-900", className)} {...props} />;
}

export function CardHeader({ title, subtitle, right, className }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 border-b border-ink-700/70 px-4 py-3", className)}>
      <div>
        <h3 className="text-[13px] font-semibold tracking-wide text-ink-100">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-ink-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Badge({ tone = "neutral", className, children }: { tone?: "neutral" | "good" | "bad" | "warn" | "info"; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        tone === "neutral" && "bg-ink-700 text-ink-300",
        tone === "good" && "bg-emerald-500/12 text-emerald-glow",
        tone === "bad" && "bg-loss/12 text-loss",
        tone === "warn" && "bg-warn/12 text-warn",
        tone === "info" && "bg-sky-500/12 text-sky-300",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, sub, tone, className }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn"; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</div>
      <div className={cn("num mt-1 truncate text-lg font-semibold text-ink-100", tone === "good" && "text-emerald-glow", tone === "bad" && "text-loss", tone === "warn" && "text-warn")}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink-400">{sub}</div>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { suffix?: ReactNode; prefix?: ReactNode }>(
  ({ className, suffix, prefix, ...props }, ref) => (
    <div className={cn("flex h-10 items-center rounded-lg border border-ink-700 bg-ink-850 px-3 focus-within:border-emerald-500/60", className)}>
      {prefix && <span className="mr-2 text-sm text-ink-400">{prefix}</span>}
      <input ref={ref} className="num w-full min-w-0 bg-transparent text-sm text-ink-100 outline-none placeholder:text-ink-600" {...props} />
      {suffix && <span className="ml-2 shrink-0 text-xs text-ink-400">{suffix}</span>}
    </div>
  ),
);
Input.displayName = "Input";

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-ink-300">
        <span>{label}</span>
        {hint && <span className="text-ink-400">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

/** Horizontal usage meter; turns amber at 70% and red at 100%. */
export function Meter({ value, max, className, invert }: { value: number; max: number; className?: string; invert?: boolean }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const color = invert ? "bg-emerald-500" : pct >= 100 ? "bg-loss" : pct >= 70 ? "bg-warn" : "bg-emerald-500";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-ink-700", className)}>
      <div className={cn("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Segmented<T extends string | number>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; tone?: "good" | "bad" }[]; className?: string }) {
  return (
    <div className={cn("grid gap-1 rounded-lg bg-ink-850 p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-md text-sm font-semibold transition-colors",
            value === o.value
              ? o.tone === "bad"
                ? "bg-loss text-white"
                : o.tone === "good"
                  ? "bg-emerald-500 text-[#04120c]"
                  : "bg-ink-600 text-ink-100"
              : "text-ink-400 hover:text-ink-100",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="text-sm font-semibold text-ink-100">{title}</div>
      {children && <div className="mt-1 max-w-sm text-xs text-ink-400">{children}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-9 rounded-full transition-colors disabled:opacity-40", checked ? "bg-emerald-500" : "bg-ink-600")}
    >
      <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", checked ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}
