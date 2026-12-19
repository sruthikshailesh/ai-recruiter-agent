"use client";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Download,
  FileSearch,
  FileText,
  Flag,
  HelpCircle,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import clsx from "clsx";
import { api, type AppState } from "@/lib/store";
import { effectiveBucket } from "@/lib/scoring";
import type { Bucket, Candidate, Email, Status, VerifiedEvidence } from "@/lib/schemas";
import { Button, Card, Chip, ScoreRing, Spinner, StatWidget, copyText, inputCls } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  patchCandidate: (id: string, fn: (c: Candidate) => Candidate) => void;
  screening: boolean;
  rescreen: (onlyIds?: string[]) => void;
  goResumes: () => void;
  goPublish: () => void;
  onAudit: (candidateId: string) => void;
};

const BUCKETS: {
  id: Bucket;
  title: string;
  blurb: string;
  dot: string;
  headerBg: string;
  countBg: string;
  defaultEmail: "invite" | "clarify" | "reject";
}[] = [
  {
    id: "shortlist",
    title: "Shortlist",
    blurb: "Interview now",
    dot: "bg-teal-500",
    headerBg: "border-teal-600/20 bg-teal-500/[0.08] text-teal-950",
    countBg: "bg-teal-600/15 text-teal-900",
    defaultEmail: "invite",
  },
  {
    id: "maybe",
    title: "Maybe",
    blurb: "Needs clarification",
    dot: "bg-amber-500",
    headerBg: "border-amber-600/20 bg-amber-500/[0.09] text-amber-950",
    countBg: "bg-amber-600/15 text-amber-900",
    defaultEmail: "clarify",
  },
  {
    id: "archive",
    title: "Archive",
    blurb: "Not a fit now",
    dot: "bg-slate-400",
    headerBg: "border-slate-900/[0.08] bg-slate-900/[0.045] text-slate-900",
    countBg: "bg-slate-900/[0.09] text-slate-700",
    defaultEmail: "reject",
  },
];

const STATUS_META: Record<Status, { label: string; icon: typeof CheckCircle2; cls: string }> = {
  met: { label: "Met", icon: CheckCircle2, cls: "text-emerald-700" },
  partial: { label: "Thin", icon: CircleDashed, cls: "text-amber-600" },
  unclear: { label: "Unclear", icon: HelpCircle, cls: "text-amber-600" },
  missing: { label: "Missing", icon: XCircle, cls: "text-rose-600" },
  flagged: { label: "Flagged", icon: Flag, cls: "text-rose-600" },
};

export function ResultsTab({
  state,
  update,
  patchCandidate,
  screening,
  rescreen,
  goResumes,
  goPublish,
  onAudit,
}: Props) {
  const [emailFor, setEmailFor] = useState<{
    c: Candidate;
    kind: "invite" | "clarify" | "reject";
  } | null>(null);
  const [brief, setBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);
  const [query, setQuery] = useState("");

  const all = state.candidates;
  const done = all.filter((c) => c.status === "done");
  const mixed = done.some((c) => c.engine === "live") && done.some((c) => c.engine === "demo");
  const needsRun = all.filter((c) => c.status !== "done" || c.stale);
  const q = query.trim().toLowerCase();
  const matchesQuery = (c: Candidate) => {
    if (!q) return true;
    const hay = [
      c.name,
      c.headline,
      c.bucketReason,
      c.email,
      ...(c.evidence ?? []).filter((e) => e.status === "met").map((e) => e.label),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  };
  const byBucket = (b: Bucket) =>
    done
      .filter((c) => effectiveBucket(c) === b && matchesQuery(c))
      .sort((a, z) => (z.score ?? 0) - (a.score ?? 0));

  const shortlist = byBucket("shortlist");
  const maybe = byBucket("maybe");
  const archive = byBucket("archive");
  const avgScore =
    done.length > 0
      ? Math.round(done.reduce((acc, c) => acc + (c.score ?? 0), 0) / done.length)
      : null;

  async function makeBrief() {
    if (!state.rubric) return;
    setBriefLoading(true);
    try {
      const top = shortlist.slice(0, 3);
      const out = await api<{ brief: string }>("/api/brief", {
        top,
        rubric: state.rubric,
        forceDemo: state.forceDemo,
      });
      setBrief(out.brief);
    } catch {
      setBrief("Could not generate the brief. Try again.");
    } finally {
      setBriefLoading(false);
    }
  }

  function exportCsv() {
    const rows = [["Name", "Email", "Bucket", "Score", "Headline", "Reason"]];
    for (const c of done)
      rows.push([
        c.name ?? "",
        c.email ?? "",
        effectiveBucket(c) ?? "",
        String(c.score ?? ""),
        c.headline ?? "",
        c.bucketReason ?? "",
      ]);
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "shortlist.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (all.length === 0)
    return (
      <Card tone="strong" className="mx-auto max-w-lg p-10 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-white/90 bg-white/70 text-slate-500 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.14)]">
          <FileText size={20} />
        </div>
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
          No candidates screened yet
        </h2>
        <p className="mt-1.5 text-[13.5px] text-slate-600">
          Upload resumes or load the sample batch to inspect quote-verified evaluations.
        </p>
        <Button className="mt-5" onClick={goResumes}>
          Add resumes
          <ArrowRight size={15} />
        </Button>
      </Card>
    );

  const pct = (n: number) => (done.length ? `${(n / done.length) * 100}%` : "0%");
  const pctLabel = (n: number) => (done.length ? `${Math.round((n / done.length) * 100)}%` : "0%");

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <Card tone="strong" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-teal-700">
            Screening results
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[20px] font-semibold tracking-[-0.025em] text-slate-900">
              {state.rubric?.roleTitle ?? "Results"}
            </h2>
            <span className="font-mono text-[12px] tabular-nums text-slate-500">
              {done.length}/{all.length} screened
            </span>
          </div>
          {screening && (
            <div className="mt-2 max-w-sm">
              <p className="flex items-center gap-2 text-[12.5px] text-teal-800">
                <Spinner /> Screening batch — {done.length} of {all.length} complete
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-teal-600/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${all.length ? Math.max(6, Math.round((done.length / all.length) * 100)) : 0}%` }}
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {done.length > 0 && (
            <div className="relative">
              <Search size={13.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter candidates or skills..."
                aria-label="Filter candidates"
                className="glass-well w-52 rounded-xl py-1.5 pl-8 pr-3 text-[12.5px] text-slate-800 placeholder:text-slate-400"
              />
            </div>
          )}
          {needsRun.length > 0 && !screening && (
            <Button variant="accent" size="sm" onClick={() => rescreen()}>
              <RefreshCw size={14} />
              {needsRun.some((c) => c.stale)
                ? "Re-run for new criteria"
                : `Screen ${needsRun.length} remaining`}
            </Button>
          )}
          {done.length > 0 && !screening && (
            <Button variant="outline" size="sm" onClick={() => rescreen(done.map((c) => c.id))}>
              <RefreshCw size={14} /> Re-run all
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={done.length === 0}>
            <Download size={14} /> Export CSV
          </Button>
        </div>
      </Card>

      {/* Frosted KPI Widgets + Pipeline Distribution Bar */}
      {done.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatWidget label="Shortlist" value={shortlist.length} hint={pctLabel(shortlist.length)} accent="teal" />
            <StatWidget label="Maybe" value={maybe.length} hint={pctLabel(maybe.length)} accent="amber" />
            <StatWidget label="Archive" value={archive.length} hint={pctLabel(archive.length)} accent="slate" />
            <StatWidget
              label="Avg score"
              value={avgScore ?? "—"}
              hint="out of 100"
              icon={<ScoreRing score={avgScore ?? 0} bucket={avgScore && avgScore >= 70 ? "shortlist" : "maybe"} size={34} />}
            />
          </div>

          <div className="glass-tile overflow-hidden rounded-full p-1">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.05]">
              {shortlist.length > 0 && (
                <div
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                  style={{ width: pct(shortlist.length) }}
                  title={`Shortlist: ${shortlist.length}`}
                />
              )}
              {maybe.length > 0 && (
                <div
                  className="bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                  style={{ width: pct(maybe.length) }}
                  title={`Maybe: ${maybe.length}`}
                />
              )}
              {archive.length > 0 && (
                <div
                  className="bg-slate-400/70 transition-all duration-500"
                  style={{ width: pct(archive.length) }}
                  title={`Archive: ${archive.length}`}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-flight / Pending / Errored Pills */}
      {all.some((c) => c.status === "screening" || c.status === "pending" || c.status === "error") && (
        <Card tone="subtle" className="p-3.5">
          <ul className="flex flex-wrap gap-2 text-[12.5px]">
            {all
              .filter((c) => c.status !== "done")
              .map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/60 px-3 py-1.5 ring-1 ring-slate-900/[0.04]"
                >
                  {c.status === "screening" && <Spinner className="text-teal-600" />}
                  <span className="max-w-48 truncate font-medium text-slate-800">
                    {c.fileName ?? c.text.split("\n")[0].slice(0, 30)}
                  </span>
                  {c.status === "error" && (
                    <>
                      <span className="text-rose-700">{c.error}</span>
                      <button
                        className="cursor-pointer font-medium text-slate-900 underline underline-offset-2"
                        onClick={() => rescreen([c.id])}
                      >
                        Retry
                      </button>
                    </>
                  )}
                  {c.status === "pending" && (
                    <span className="font-mono text-[10.5px] uppercase text-slate-400">waiting</span>
                  )}
                </li>
              ))}
          </ul>
        </Card>
      )}

      {/* Three Frosted Bucket Columns */}
      <div className="grid gap-4 lg:grid-cols-3">
        {BUCKETS.map((b) => {
          const list = byBucket(b.id);
          return (
            <div key={b.id} className="min-w-0 space-y-3">
              <div
                className={clsx(
                  "flex items-center justify-between rounded-2xl border px-4 py-2.5 backdrop-blur-xl",
                  b.headerBg
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span className={clsx("h-2.5 w-2.5 rounded-full", b.dot)} />
                  <span className="text-[14.5px] font-semibold tracking-[-0.015em]">{b.title}</span>
                  <span className={clsx("rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums", b.countBg)}>
                    {list.length}
                  </span>
                </div>
                <span className="text-[11.5px] opacity-75">{b.blurb}</span>
              </div>

              <div className="space-y-3">
                {list.map((c, i) => (
                  <CandidateCard
                    key={c.id}
                    c={c}
                    rank={b.id === "shortlist" ? i + 1 : undefined}
                    showEngine={mixed}
                    onMove={(to) => patchCandidate(c.id, (x) => ({ ...x, override: to }))}
                    onEmail={() => setEmailFor({ c, kind: b.defaultEmail })}
                    onAudit={() => onAudit(c.id)}
                  />
                ))}
                {list.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-900/10 bg-white/25 p-6 text-center text-[12.5px] text-slate-500">
                    Nobody in {b.title.toLowerCase()}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Hiring Manager Brief Glass Widget */}
      {shortlist.length > 0 && (
        <Card tone="strong" className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-teal-700">
                Executive handoff
              </p>
              <h3 className="mt-0.5 flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
                <FileText size={16} className="text-slate-500" />
                Hiring manager brief
              </h3>
              <p className="mt-0.5 text-[13px] text-slate-500">
                One tight paragraph on why the top {Math.min(3, shortlist.length)} made the cut.
              </p>
            </div>
            <Button onClick={makeBrief} disabled={briefLoading} size="sm">
              {briefLoading && <Spinner />}
              {brief ? "Regenerate" : "Generate brief"}
            </Button>
          </div>
          {brief && (
            <div className="mt-4">
              <textarea
                className={clsx(inputCls, "glass-scroll h-32 leading-relaxed")}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                aria-label="Hiring manager brief"
              />
              <Button
                variant="outline"
                size="sm"
                className="mt-2.5"
                onClick={async () => {
                  if (await copyText(brief)) {
                    setBriefCopied(true);
                    setTimeout(() => setBriefCopied(false), 1500);
                  }
                }}
              >
                {briefCopied ? "Copied brief" : "Copy brief"}
              </Button>
            </div>
          )}
        </Card>
      )}

      {done.length > 0 && (
        <div className="flex justify-end">
          <Button variant="outline" onClick={goPublish}>
            Next: publish job posting
            <ArrowRight size={15} />
          </Button>
        </div>
      )}

      {emailFor && state.rubric && (
        <EmailModal
          key={emailFor.c.id}
          candidate={emailFor.c}
          initialKind={emailFor.kind}
          state={state}
          onClose={() => setEmailFor(null)}
          onUpdateSender={(v) => update((s) => ({ ...s, sender: v }))}
        />
      )}
    </div>
  );
}

function CandidateCard({
  c,
  rank,
  showEngine,
  onMove,
  onEmail,
  onAudit,
}: {
  c: Candidate;
  rank?: number;
  showEngine: boolean;
  onMove: (b: Bucket) => void;
  onEmail: () => void;
  onAudit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ev = c.evidence ?? [];
  const bucket = effectiveBucket(c) ?? "maybe";
  const strengths = ev
    .filter((e) => e.type !== "red_flag" && e.status === "met")
    .sort((a, b) => b.weight - a.weight);
  const gaps = ev.filter((e) => e.type === "must" && e.status !== "met");
  const flags = ev.filter((e) => e.status === "flagged");
  const unverified = ev.filter((e) => e.quote && !e.quoteVerified).length;

  return (
    <Card className="overflow-hidden transition duration-150 hover:bg-white/[0.66]">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {rank && (
                <span className="inline-flex h-5 items-center rounded-md bg-teal-600/12 px-1.5 font-mono text-[10.5px] font-semibold tabular-nums text-teal-800">
                  #{rank}
                </span>
              )}
              <h4 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                {c.name}
              </h4>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-slate-500">
              {c.headline}
              {c.yearsExperience ? ` · ${c.yearsExperience} yrs` : ""}
            </p>
          </div>
          <ScoreRing score={c.score} bucket={bucket} size={48} />
        </div>

        <p className="mt-2.5 text-[13px] leading-relaxed text-slate-700">{c.bucketReason}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {strengths.slice(0, 3).map((s) => (
            <Chip key={s.criterionId} tone="green">
              <CheckCircle2 size={11.5} /> {short(s.label)}
            </Chip>
          ))}
          {gaps.map((g) => (
            <Chip key={g.criterionId} tone={g.status === "missing" ? "red" : "amber"}>
              <AlertTriangle size={11.5} /> {short(g.label)}: {STATUS_META[g.status].label.toLowerCase()}
            </Chip>
          ))}
          {flags.map((f) => (
            <Chip key={f.criterionId} tone="red">
              <Flag size={11.5} /> {short(f.label)}
            </Chip>
          ))}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-900/[0.055] pt-3">
          <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <ChevronDown size={14} className={clsx("transition-transform duration-200", open && "rotate-180")} />
            Evidence
          </Button>
          <Button variant="outline" size="sm" onClick={onEmail}>
            <Mail size={13.5} />
            {bucket === "shortlist" ? "Invite" : bucket === "maybe" ? "Ask" : "Reject"}
          </Button>
          <Button variant="ghost" size="sm" onClick={onAudit} title="Open full 4-stage ATS & bullet audit">
            <FileSearch size={13.5} />
            Audit
          </Button>
          <select
            aria-label={`Move ${c.name}`}
            className="glass-well ml-auto cursor-pointer rounded-xl px-2 py-1.5 text-[12px] font-medium text-slate-700"
            value={bucket}
            onChange={(e) => onMove(e.target.value as Bucket)}
          >
            <option value="shortlist">→ Shortlist</option>
            <option value="maybe">→ Maybe</option>
            <option value="archive">→ Archive</option>
          </select>
        </div>

        {c.override && c.override !== c.bucket && (
          <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.04em] text-slate-500">
            Manually moved from {c.bucket}
          </p>
        )}
        {showEngine && c.engine === "demo" && (
          <p className="mt-1.5 text-[11px] text-amber-800">
            Scored by offline rules (live engine unavailable for this one)
          </p>
        )}
      </div>

      {open && (
        <div className="border-t border-slate-900/[0.06] bg-white/45 p-4">
          <p className="mb-3.5 text-[13px] leading-relaxed text-slate-700">{c.summary}</p>
          <ul className="space-y-3">
            {ev.map((e) => (
              <EvidenceRow key={e.criterionId} e={e} />
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-1.5 border-t border-slate-900/[0.05] pt-3 text-[11.5px] text-slate-500">
            <ShieldCheck size={13.5} className="text-teal-700" />
            {unverified === 0
              ? "Every quote above was verified verbatim in the resume."
              : `${unverified} quote${unverified > 1 ? "s" : ""} could not be matched and were downgraded.`}
          </p>
        </div>
      )}
    </Card>
  );
}

function EvidenceRow({ e }: { e: VerifiedEvidence }) {
  const m = STATUS_META[e.status];
  const quiet = e.type === "red_flag" && e.status === "missing";
  return (
    <li className="text-[13px]">
      <div className="flex items-start gap-2.5">
        <m.icon size={15} className={clsx("mt-0.5 shrink-0", quiet ? "text-slate-300" : m.cls)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-slate-900">{e.label}</span>
            <span className={clsx("text-[11.5px] font-medium", quiet ? "text-slate-400" : m.cls)}>
              {quiet ? "None found" : m.label}
            </span>
            <span className="rounded bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-500">
              {e.type === "must" ? "must" : e.type === "nice" ? "nice" : "flag"}
            </span>
          </div>
          {e.quote && (
            <blockquote
              className={clsx(
                "mt-1.5 rounded-r-lg border-l-2 bg-white/60 py-1.5 pl-3 pr-2.5 text-[12.5px] italic text-slate-700",
                e.quoteVerified ? "border-teal-500" : "border-slate-300"
              )}
            >
              &ldquo;{e.quote}&rdquo;
              {e.quoteVerified && (
                <span className="ml-2 inline-block rounded-full bg-teal-500/12 px-1.5 py-0.5 font-mono text-[9.5px] not-italic uppercase tracking-[0.04em] text-teal-800">
                  verified
                </span>
              )}
            </blockquote>
          )}
          {!quiet && <p className="mt-1 text-[12px] text-slate-500">{e.note}</p>}
        </div>
      </div>
    </li>
  );
}

const short = (s: string) => (s.length > 34 ? s.slice(0, 32) + "..." : s);

function EmailModal({
  candidate,
  initialKind,
  state,
  onClose,
  onUpdateSender,
}: {
  candidate: Candidate;
  initialKind: "invite" | "clarify" | "reject";
  state: AppState;
  onClose: () => void;
  onUpdateSender: (v: string) => void;
}) {
  const [kind, setKind] = useState(initialKind);
  const [email, setEmail] = useState<Email | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ email: Email }>("/api/email", {
      kind,
      candidate,
      rubric: state.rubric,
      sender: state.sender,
      forceDemo: state.forceDemo,
    })
      .then((out) => !cancelled && setEmail(out.email))
      .catch(() => !cancelled && setEmail({ subject: "", body: "Could not draft this email. Try again." }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const mailto = email
    ? `mailto:${candidate.email ?? ""}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`
    : "#";

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-slate-950/25 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Draft email"
    >
      <div className="glass-panel-strong animate-panel-enter max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[26px] p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-teal-700">
              Candidate outreach
            </p>
            <h3 className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] text-slate-900">
              Email to {candidate.name}
            </h3>
            <p className="text-[12.5px] text-slate-500">
              {candidate.email ?? "No email found in the resume"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-900/[0.06] hover:text-slate-900"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Segmented pill switcher */}
        <div className="mb-4 inline-flex gap-1 rounded-2xl border border-slate-900/[0.05] bg-slate-900/[0.045] p-1">
          {(["invite", "clarify", "reject"] as const).map((k) => (
            <button
              key={k}
              onClick={() => {
                if (k === kind) return;
                setLoading(true);
                setKind(k);
              }}
              className={clsx(
                "cursor-pointer rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition-all",
                kind === k
                  ? "glass-pill-active text-slate-950"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {k === "invite" ? "Interview invite" : k === "clarify" ? "Clarifying question" : "Rejection"}
            </button>
          ))}
        </div>

        {loading || !email ? (
          <div className="grid h-52 place-items-center text-slate-500">
            <div className="flex items-center gap-2 text-[13px]">
              <Spinner /> Drafting message...
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <input
              className={clsx(inputCls, "font-medium")}
              value={email.subject}
              aria-label="Subject"
              onChange={(e) => setEmail({ ...email, subject: e.target.value })}
            />
            <textarea
              className={clsx(inputCls, "glass-scroll h-64 leading-relaxed")}
              value={email.body}
              aria-label="Body"
              onChange={(e) => setEmail({ ...email, body: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <input
                className="glass-well w-48 rounded-xl px-3 py-1.5 text-[13px]"
                value={state.sender}
                aria-label="Sign-off name"
                onChange={(e) => onUpdateSender(e.target.value)}
              />
              <span className="text-[11.5px] text-slate-500">
                sign-off (regenerate after changing)
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                onClick={async () => {
                  setCopied(await copyText(`Subject: ${email.subject}\n\n${email.body}`));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied email" : "Copy email"}
              </Button>
              <a
                href={mailto}
                className="inline-flex items-center rounded-xl border border-white/80 bg-white/60 px-4 py-2 text-[13.5px] font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-slate-900/[0.06] transition hover:bg-white/85"
              >
                Open in mail app
              </a>
            </div>
            <p className="text-[11.5px] text-slate-500">
              Nothing is sent automatically. You review and send it yourself.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
