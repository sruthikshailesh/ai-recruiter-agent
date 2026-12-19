"use client";
import clsx from "clsx";
import { useBusyCount } from "@/lib/busy";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "accent" | "ghost" | "outline" | "danger";
  size?: "md" | "sm";
}) {
  return (
    <button
      {...props}
      className={clsx(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-medium tracking-[-0.01em] transition-all duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:active:scale-100",
        size === "md" ? "px-4 py-2 text-[13.5px]" : "px-2.5 py-1.5 text-[12.5px]",
        variant === "primary" && "btn-obsidian",
        variant === "accent" && "btn-teal",
        variant === "outline" &&
          "border border-white/80 bg-white/60 text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-slate-900/[0.06] backdrop-blur-md hover:bg-white/85 hover:text-slate-950 disabled:opacity-45",
        variant === "ghost" &&
          "text-slate-600 hover:bg-white/55 hover:text-slate-900 disabled:opacity-45",
        variant === "danger" &&
          "text-rose-700 hover:bg-rose-500/10 hover:text-rose-800 disabled:opacity-45",
        className
      )}
    />
  );
}

export function Card({
  tone = "default",
  className,
  children,
}: {
  tone?: "default" | "strong" | "subtle";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={clsx(
        "rounded-[22px]",
        tone === "default" && "glass-panel",
        tone === "strong" && "glass-panel-strong",
        tone === "subtle" && "glass-tile",
        className
      )}
    >
      {children}
    </section>
  );
}

export function Chip({
  tone = "slate",
  className,
  children,
}: {
  tone?: "stone" | "slate" | "green" | "amber" | "red" | "teal";
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    stone: "bg-slate-900/[0.045] text-slate-700 ring-slate-900/[0.07]",
    slate: "bg-slate-900/[0.045] text-slate-700 ring-slate-900/[0.07]",
    green: "bg-emerald-500/[0.11] text-emerald-800 ring-emerald-600/[0.18]",
    amber: "bg-amber-500/[0.12] text-amber-900 ring-amber-600/[0.2]",
    red: "bg-rose-500/[0.10] text-rose-800 ring-rose-600/[0.18]",
    teal: "bg-neutral-900/[0.11] text-neutral-800 ring-neutral-900/15",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset backdrop-blur-sm",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  align = "left",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  align?: "left" | "between";
}) {
  const switchEl = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative inline-flex h-[20px] w-[36px] shrink-0 cursor-pointer items-center rounded-full border transition-all duration-200",
        checked
          ? "border-amber-600/30 bg-amber-500/85 shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)]"
          : "border-slate-900/12 bg-slate-900/[0.09] shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]"
      )}
    >
      <span
        className={clsx(
          "pointer-events-none inline-block h-[14px] w-[14px] rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.22)] transition-transform duration-200",
          checked ? "translate-x-[18px]" : "translate-x-[2px]"
        )}
      />
    </button>
  );

  if (align === "between") {
    return (
      <label className="flex w-full cursor-pointer select-none items-center justify-between gap-2 text-[12px] font-medium text-slate-600 transition hover:text-slate-900">
        <span>{label}</span>
        {switchEl}
      </label>
    );
  }

  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-slate-600 transition hover:text-slate-900">
      {switchEl}
      <span>{label}</span>
    </label>
  );
}

export function ScoreRing({
  score,
  bucket = "maybe",
  size = 52,
}: {
  score: number | undefined;
  bucket?: "shortlist" | "maybe" | "archive";
  size?: number;
}) {
  const safe = Math.max(0, Math.min(100, score ?? 0));
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (safe / 100) * circ;

  const palette = {
    shortlist: { stroke: "#0d9488", track: "rgba(13, 148, 136, 0.14)", text: "text-neutral-800" },
    maybe: { stroke: "#d97706", track: "rgba(217, 119, 6, 0.15)", text: "text-amber-900" },
    archive: { stroke: "#64748b", track: "rgba(100, 116, 139, 0.16)", text: "text-slate-700" },
  }[bucket];

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      aria-label={`Match score ${safe}`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.track}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={clsx("text-[14px] font-semibold tabular-nums tracking-[-0.02em]", palette.text)}>
          {score ?? "—"}
        </span>
      </div>
    </div>
  );
}

export function StatWidget({
  label,
  value,
  hint,
  accent,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: "teal" | "amber" | "rose" | "slate";
  icon?: ReactNode;
}) {
  const dot = {
    teal: "bg-neutral-900",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    slate: "bg-slate-400",
  };
  return (
    <div className="glass-tile flex flex-col justify-between rounded-2xl px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          {accent && <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", dot[accent])} />}
          <span className="truncate">{label}</span>
        </span>
        {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[26px] font-semibold leading-none tabular-nums tracking-[-0.035em] text-slate-900">
          {value}
        </span>
        {hint && (
          <span className="truncate text-[11px] font-medium text-slate-400">{hint}</span>
        )}
      </div>
    </div>
  );
}

export function WeightMeter({
  value,
  onChange,
  tone = "teal",
}: {
  value: number;
  onChange: (w: number) => void;
  tone?: "teal" | "slate" | "rose";
}) {
  const activeColor = {
    teal: "bg-neutral-900",
    slate: "bg-slate-600",
    rose: "bg-rose-500",
  }[tone];

  return (
    <div
      className="inline-flex items-center gap-[5px] rounded-xl border border-slate-900/[0.07] bg-white/60 px-2.5 py-[9px] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
      role="group"
      aria-label={`Weight ${value} of 5`}
    >
      <span className="mr-0.5 text-[11px] font-medium tabular-nums text-slate-500">
        {value}/5
      </span>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`Set weight to ${n}`}
          title={`Weight ${n}`}
          className={clsx(
            "h-3.5 w-[5px] cursor-pointer rounded-full transition-all duration-150 hover:scale-y-125",
            n <= value ? activeColor : "bg-slate-900/[0.11] hover:bg-slate-900/[0.22]"
          )}
        />
      ))}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-xs font-medium text-slate-600">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputBase =
  "glass-well rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150";
export const inputCls = `w-full ${inputBase}`;

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        "inline-block h-3.5 w-3.5 animate-spin rounded-full border-[1.75px] border-current border-t-transparent",
        className
      )}
      aria-label="Loading"
    />
  );
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Animated bar. Pass `value` (0-100) for determinate progress, omit it for an indeterminate sweep. */
export function LoadingBar({ label, value, className }: { label?: string; value?: number; className?: string }) {
  const determinate = typeof value === "number";
  return (
    <div className={clsx("w-full", className)} role="progressbar" aria-label={label ?? "Working"} aria-valuenow={determinate ? Math.round(value) : undefined}>
      {label && <p className="mb-1.5 text-[12.5px] font-medium text-neutral-700">{label}</p>}
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-neutral-900/10">
        {determinate ? (
          <div
            className="loadbar-fill h-full rounded-full bg-neutral-900 transition-[width] duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(6, value))}%` }}
          />
        ) : (
          <div className="loadbar-sweep absolute inset-y-0 w-2/5 rounded-full bg-neutral-900" />
        )}
      </div>
    </div>
  );
}

/** Thin bar pinned to the top of the page whenever any AI request is running. */
export function GlobalLoadingBar() {
  const busy = useBusyCount() > 0;
  return (
    <div
      aria-hidden={!busy}
      className={clsx(
        "pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden transition-opacity duration-300",
        busy ? "opacity-100" : "opacity-0"
      )}
    >
      <div className="loadbar-sweep absolute inset-y-0 w-1/3 bg-neutral-950 shadow-[0_0_10px_rgba(0,0,0,0.45)]" />
    </div>
  );
}
