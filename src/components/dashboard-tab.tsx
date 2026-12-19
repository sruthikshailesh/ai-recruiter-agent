"use client";
import { useMemo } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Circle,
  Eye,
  FileSearch,
  FileText,
  FlaskConical,
  Megaphone,
  MessageSquareQuote,
  SlidersHorizontal,
} from "lucide-react";
import clsx from "clsx";
import type { AppState } from "@/lib/store";
import { effectiveBucket } from "@/lib/scoring";
import { runResumeAudit } from "@/lib/resume-audit";
import { Button, Card } from "./ui";

type Props = {
  state: AppState;
  goScorecard: () => void;
  goResumes: () => void;
  goResults: () => void;
  goAudit: (candidateId?: string) => void;
  goPublish: () => void;
  onLoadSamples: () => void;
};

/** Clean segmented semi-circle gauge inspired by executive dashboards (mineral-teal palette). */
function SemiArcGauge({ value }: { value: number | null }) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const segments = 5;
  const cx = 110;
  const cy = 104;
  const r = 80;
  const gapDeg = 7;
  const spanDeg = (180 - gapDeg * (segments - 1)) / segments;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcPath = (startDeg: number, endDeg: number) => {
    const x1 = cx - r * Math.cos(toRad(startDeg));
    const y1 = cy - r * Math.sin(toRad(startDeg));
    const x2 = cx - r * Math.cos(toRad(endDeg));
    const y2 = cy - r * Math.sin(toRad(endDeg));
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  const knobDeg = (pct / 100) * 180;
  const knobX = cx - r * Math.cos(toRad(knobDeg));
  const knobY = cy - r * Math.sin(toRad(knobDeg));

  return (
    <div className="relative mx-auto w-full max-w-[224px] aspect-[220/122]">
      <svg
        viewBox="0 0 220 120"
        className="h-full w-full overflow-visible"
        aria-label={value === null ? "No score yet" : `Average match score ${value}%`}
      >
        {Array.from({ length: segments }).map((_, i) => {
          const start = i * (spanDeg + gapDeg);
          const end = start + spanDeg;
          const mid = (start + end) / 2;
          const active = value !== null && mid <= knobDeg + 6;
          return (
            <path
              key={i}
              d={arcPath(start, end)}
              fill="none"
              strokeWidth="12"
              strokeLinecap="round"
              stroke={
                active
                  ? i < 2
                    ? "#5eead4"
                    : i < 4
                      ? "#14b8a6"
                      : "#0f766e"
                  : "rgba(15, 23, 42, 0.08)"
              }
              className="transition-all duration-500"
            />
          );
        })}
        {value !== null && (
          <circle
            cx={knobX}
            cy={knobY}
            r="8.5"
            fill="#0f172a"
            stroke="#ffffff"
            strokeWidth="3"
            className="transition-all duration-500"
          />
        )}
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
        <div className="text-[38px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-slate-900">
          {value === null ? "—" : value}
          {value !== null && <span className="ml-0.5 text-lg font-medium text-slate-400">%</span>}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {value === null ? "Screen resumes to score" : "Avg match across batch"}
        </p>
      </div>
    </div>
  );
}

/** Minimal geometric document-scan visual (Linear/Raycast aesthetic, no clipart). */
function ScanIllustration() {
  return (
    <div className="relative hidden h-[104px] w-[96px] shrink-0 sm:block" aria-hidden="true">
      <div className="absolute inset-0 rounded-2xl border border-white/85 bg-white/65 p-3 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.16)] ring-1 ring-slate-900/[0.05]">
        <div className="mb-2.5 flex items-center gap-1.5">
          <div className="h-4 w-4 rounded-full bg-neutral-900/20 ring-1 ring-neutral-900/20" />
          <div className="h-1.5 w-10 rounded-full bg-slate-900/15" />
        </div>
        <div className="space-y-2">
          <div className="h-1.5 w-full rounded-full bg-slate-900/10" />
          <div className="h-1.5 w-4/5 rounded-full bg-slate-900/10" />
          <div className="h-1.5 w-full rounded-full bg-neutral-900/35" />
          <div className="h-1.5 w-3/5 rounded-full bg-slate-900/10" />
          <div className="h-1.5 w-5/6 rounded-full bg-slate-900/10" />
        </div>
        {/* Crisp horizontal scan beam */}
        <div className="absolute inset-x-1.5 top-[58%] h-[2px] rounded-full bg-gradient-to-r from-transparent via-neutral-900 to-transparent shadow-[0_0_12px_rgba(20,184,166,0.7)]" />
      </div>
    </div>
  );
}

export function DashboardTab({
  state,
  goScorecard,
  goResumes,
  goResults,
  goAudit,
  goPublish,
  onLoadSamples,
}: Props) {
  const all = state.candidates;
  const done = all.filter((c) => c.status === "done");
  const shortlist = done.filter((c) => effectiveBucket(c) === "shortlist");
  const maybe = done.filter((c) => effectiveBucket(c) === "maybe");
  const archive = done.filter((c) => effectiveBucket(c) === "archive");

  const avgScore =
    done.length > 0
      ? Math.round(done.reduce((sum, c) => sum + (c.score ?? 0), 0) / done.length)
      : null;

  // Score distribution across 6 buckets (0-20, 20-40, 40-60, 60-75, 75-90, 90-100)
  const bars = useMemo(() => {
    const screened = state.candidates.filter((c) => c.status === "done");
    const ranges = [
      { label: "<20", min: 0, max: 19 },
      { label: "20+", min: 20, max: 39 },
      { label: "40+", min: 40, max: 59 },
      { label: "60+", min: 60, max: 74 },
      { label: "75+", min: 75, max: 89 },
      { label: "90+", min: 90, max: 100 },
    ];
    const counts = ranges.map((r) => ({
      ...r,
      count: screened.filter((c) => (c.score ?? 0) >= r.min && (c.score ?? 0) <= r.max).length,
    }));
    const peak = Math.max(1, ...counts.map((b) => b.count));
    const peakIdx = counts.reduce((best, b, idx) => (b.count >= counts[best].count ? idx : best), 4);
    return counts.map((b, idx) => ({
      ...b,
      heightPct: screened.length === 0 ? 12 : Math.max(14, (b.count / peak) * 100),
      highlight: screened.length > 0 && idx === peakIdx && b.count > 0,
    }));
  }, [state.candidates]);

  // Quick audit previews for recent candidates
  const recentRows = useMemo(() => {
    return all.slice(0, 5).map((c) => {
      const report = runResumeAudit(c, state.rubric);
      return { candidate: c, critical: report.counts.critical, high: report.counts.high };
    });
  }, [all, state.rubric]);

  const checklist = [
    {
      done: Boolean(state.rubric),
      title: "Build target scorecard",
      desc: state.rubric
        ? `${state.rubric.criteria.length} criteria ready for ${state.rubric.roleTitle}`
        : "Paste a job description to extract must-haves and red flags.",
      action: goScorecard,
    },
    {
      done: all.length > 0,
      title: "Load resume batch",
      desc: all.length > 0 ? `${all.length} resume${all.length > 1 ? "s" : ""} loaded in workspace` : "Drop PDF/DOCX/TXT files or load 12 sample resumes.",
      action: goResumes,
    },
    {
      done: done.length > 0,
      title: "Run quote-verified screening",
      desc: done.length > 0 ? `${done.length} screened · ${shortlist.length} shortlisted` : "Rank candidates with verbatim resume quotes.",
      action: done.length > 0 ? goResults : goResumes,
    },
    {
      done: Boolean(state.posting),
      title: "Publish bias-checked posting",
      desc: state.posting ? "Draft generated and ready to copy" : "Rewrite exclusionary wording and pick distribution channels.",
      action: goPublish,
    },
  ];

  const tools = [
    {
      title: "ATS Parser Check",
      desc: "Inspect raw extracted text, layout traps, date consistency, and embedded links.",
      icon: Eye,
      action: () => goAudit(),
    },
    {
      title: "JD Alignment",
      desc: "Separate hard requirements from nice-to-haves and spot unshown vs. missing skills.",
      icon: SlidersHorizontal,
      action: () => (state.rubric && all.length > 0 ? goAudit() : goScorecard()),
    },
    {
      title: "Impact & Rewrites",
      desc: "Catch passive bullets, clichés, and get honest Before → After rewrite templates.",
      icon: MessageSquareQuote,
      action: () => goAudit(),
    },
    {
      title: "Bias-Checked Posting",
      desc: "Generate inclusive job descriptions with ranked distribution recommendations.",
      icon: Megaphone,
      action: goPublish,
    },
  ];

  const fmt2 = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="space-y-6">
      {/* Editorial Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.035em] text-slate-900 sm:text-[32px]">
            {state.rubric ? state.rubric.roleTitle : "Hiring Workspace"}
          </h1>
          <p className="mt-1 text-[14px] text-slate-500">
            {state.rubric
              ? `${state.rubric.experienceLevel} · Evidence-grounded overview and resume audit controls.`
              : "A calm, glassmorphic overview of your scorecard, candidates, and resume audits."}
          </p>
        </div>
        {all.length === 0 && (
          <Button variant="outline" size="sm" onClick={onLoadSamples}>
            <FlaskConical size={14} />
            Load sample workspace
          </Button>
        )}
      </div>

      {/* Top 3-Column Bento Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Card 1: Scan / Audit Hero Widget */}
        <Card tone="strong" className="flex items-center justify-between gap-3 p-5 sm:p-6">
          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-slate-900">
                Scan Your Resumes
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
                Simulate ATS parsing, flag weak bullets, and match against your approved rubric.
              </p>
            </div>
            <div>
              <Button
                variant="accent"
                size="sm"
                onClick={() => (all.length > 0 ? goAudit() : goResumes())}
              >
                <FileSearch size={14} />
                {all.length > 0 ? "Open Audit Lab" : "Upload Resumes"}
              </Button>
            </div>
          </div>
          <ScanIllustration />
        </Card>

        {/* Card 2: Half-Arc Score Gauge Widget */}
        <Card tone="strong" className="flex flex-col justify-between p-5 sm:p-6">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-slate-800">
              Match Score
            </h2>
            <span className="text-xs text-slate-400">Batch avg</span>
          </div>
          <SemiArcGauge value={avgScore} />
        </Card>

        {/* Card 3: Candidate Pipeline Mini Bar Chart */}
        <Card tone="strong" className="flex flex-col justify-between p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-slate-800">
              Candidate Pipeline
            </h2>
            <button
              onClick={goResults}
              className="inline-flex cursor-pointer items-center gap-0.5 text-[12px] font-medium text-slate-500 transition hover:text-slate-900"
            >
              View <ChevronRight size={13} />
            </button>
          </div>

          <div className="mt-3 flex items-baseline gap-8">
            <div>
              <div className="text-[11px] font-medium text-slate-500">Screened</div>
              <div className="text-[28px] font-semibold leading-tight tabular-nums tracking-[-0.03em] text-slate-900">
                {fmt2(done.length)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Shortlist</div>
              <div className="text-[28px] font-semibold leading-tight tabular-nums tracking-[-0.03em] text-neutral-800">
                {fmt2(shortlist.length)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Maybe</div>
              <div className="text-[28px] font-semibold leading-tight tabular-nums tracking-[-0.03em] text-slate-700">
                {fmt2(maybe.length)}
              </div>
            </div>
          </div>

          <div className="mt-4 flex h-[62px] items-end gap-2">
            {bars.map((b) => (
              <div key={b.label} className="group flex flex-1 flex-col items-center gap-1">
                <div className="relative flex h-[48px] w-full items-end">
                  {b.highlight && (
                    <span className="absolute -top-2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-neutral-900" />
                  )}
                  <div
                    className={clsx(
                      "w-full rounded-t-lg transition-all duration-500",
                      b.highlight
                        ? "bg-gradient-to-t from-slate-900 to-slate-700 shadow-[0_6px_14px_-6px_rgba(15,23,42,0.5)]"
                        : "bg-slate-900/[0.08] group-hover:bg-neutral-900/35"
                    )}
                    style={{ height: `${b.heightPct}%` }}
                    title={`${b.label}: ${b.count} candidate${b.count === 1 ? "" : "s"}`}
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-400">{b.label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Tools & Checks 4-Card Row */}
      <div className="space-y-3">
        <h2 className="px-0.5 text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
          Review Tools &amp; Checks
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map((tool) => (
            <button
              key={tool.title}
              onClick={tool.action}
              className="glass-panel group cursor-pointer rounded-[22px] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/[0.68]"
            >
              <span className="mb-3.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/90 bg-white/75 text-slate-700 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/[0.05] transition group-hover:bg-slate-900 group-hover:text-neutral-800">
                <tool.icon size={18} />
              </span>
              <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-slate-900">
                {tool.title}
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{tool.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom 2-Column Split: Recent Candidates + Next Steps */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Recent Candidates */}
        <Card tone="strong" className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
              <FileText size={16} className="text-slate-500" />
              Recent Resumes
            </h2>
            <button
              onClick={() => (all.length > 0 ? goResults() : goResumes())}
              className="cursor-pointer text-[12px] font-medium text-slate-500 transition hover:text-slate-900"
            >
              {all.length > 0 ? "View all" : "Add resumes"}
            </button>
          </div>

          {recentRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-900/10 bg-white/35 p-7 text-center">
              <p className="text-[13.5px] font-medium text-slate-700">No resumes uploaded yet</p>
              <p className="mt-1 text-[12px] text-slate-500">
                Add PDF/DOCX/TXT files or load the 12 sample candidates to test the full audit lab.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={goResumes}>
                  Add resumes
                </Button>
                <Button variant="outline" size="sm" onClick={onLoadSamples}>
                  Load samples
                </Button>
              </div>
            </div>
          ) : (
            <ul className="space-y-2">
              {recentRows.map(({ candidate: c, critical, high }) => {
                const name = c.name ?? c.fileName ?? c.text.split("\n")[0].slice(0, 34);
                const bucket = c.status === "done" ? effectiveBucket(c) : null;
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => goAudit(c.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/50 px-3.5 py-3 text-left ring-1 ring-slate-900/[0.04] transition hover:bg-white/80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={clsx(
                            "grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[12px] font-semibold",
                            bucket === "shortlist"
                              ? "bg-neutral-900/15 text-neutral-800"
                              : bucket === "maybe"
                                ? "bg-amber-500/15 text-amber-800"
                                : "bg-slate-900/[0.06] text-slate-600"
                          )}
                        >
                          <FileText size={16} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-semibold text-slate-900">
                            {name}
                          </span>
                          <span className="block truncate text-[11.5px] text-slate-500">
                            {c.headline ?? "Pending screening"}
                            {critical > 0
                              ? ` · ${critical} critical`
                              : high > 0
                                ? ` · ${high} high-impact`
                                : ""}
                          </span>
                        </span>
                      </div>

                      <span className="flex shrink-0 items-center gap-2">
                        {c.score !== undefined ? (
                          <span
                            className={clsx(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ring-1 ring-inset",
                              bucket === "shortlist"
                                ? "bg-neutral-900/12 text-neutral-800 ring-neutral-900/20"
                                : bucket === "maybe"
                                  ? "bg-amber-500/12 text-amber-900 ring-amber-600/20"
                                  : "bg-slate-900/[0.06] text-slate-700 ring-slate-900/10"
                            )}
                          >
                            <span
                              className={clsx(
                                "h-1.5 w-1.5 rounded-full",
                                bucket === "shortlist"
                                  ? "bg-neutral-900"
                                  : bucket === "maybe"
                                    ? "bg-amber-500"
                                    : "bg-slate-400"
                              )}
                            />
                            {c.score}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-900/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-500">
                            Audit
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Next Steps Checklist */}
        <Card tone="strong" className="flex flex-col justify-between p-5 sm:p-6">
          <div>
            <h2 className="mb-4 text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
              Next Steps
            </h2>
            <ul className="space-y-3">
              {checklist.map((step) => (
                <li key={step.title}>
                  <button
                    onClick={step.action}
                    className="group flex w-full cursor-pointer items-start gap-3 rounded-2xl px-2 py-1.5 text-left transition hover:bg-white/55"
                  >
                    {step.done ? (
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-neutral-800" />
                    ) : (
                      <Circle size={18} className="mt-0.5 shrink-0 text-slate-300 group-hover:text-neutral-800" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={clsx(
                          "block text-[13.5px] font-semibold",
                          step.done ? "text-slate-500 line-through decoration-slate-300" : "text-slate-900"
                        )}
                      >
                        {step.title}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-slate-500">
                        {step.desc}
                      </span>
                    </span>
                    <ArrowRight
                      size={14}
                      className="mt-1 shrink-0 text-slate-300 opacity-0 transition group-hover:translate-x-0.5 group-hover:text-slate-600 group-hover:opacity-100"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-900/[0.06] pt-3 text-[11.5px] text-slate-500">
            <span>{archive.length > 0 ? `${archive.length} archived` : "Honesty guardrails on"}</span>
            <span className="text-[11px] font-medium tabular-nums text-slate-400">
              {checklist.filter((s) => s.done).length}/{checklist.length} done
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
