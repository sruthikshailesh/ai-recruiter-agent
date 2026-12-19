"use client";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Download,
  Flag,
  HelpCircle,
  Mail,
  RefreshCw,
  ShieldCheck,
  XCircle,
  X,
  FileText,
} from "lucide-react";
import clsx from "clsx";
import { api, type AppState } from "@/lib/store";
import { effectiveBucket } from "@/lib/scoring";
import type { Bucket, Candidate, Email, Status, VerifiedEvidence } from "@/lib/schemas";
import { Button, Card, Chip, Spinner, copyText, inputCls } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  patchCandidate: (id: string, fn: (c: Candidate) => Candidate) => void;
  screening: boolean;
  rescreen: (onlyIds?: string[]) => void;
  goResumes: () => void;
  goPublish: () => void;
};

const BUCKETS: { id: Bucket; title: string; blurb: string; head: string; defaultEmail: "invite" | "clarify" | "reject" }[] = [
  { id: "shortlist", title: "Shortlist", blurb: "Interview now", head: "bg-emerald-600", defaultEmail: "invite" },
  { id: "maybe", title: "Maybe", blurb: "Needs clarification", head: "bg-amber-500", defaultEmail: "clarify" },
  { id: "archive", title: "Archive", blurb: "Not a fit for this role", head: "bg-stone-500", defaultEmail: "reject" },
];

const STATUS_META: Record<Status, { label: string; icon: typeof CheckCircle2; cls: string }> = {
  met: { label: "Met", icon: CheckCircle2, cls: "text-emerald-700" },
  partial: { label: "Thin", icon: CircleDashed, cls: "text-amber-600" },
  unclear: { label: "Unclear", icon: HelpCircle, cls: "text-amber-600" },
  missing: { label: "Missing", icon: XCircle, cls: "text-red-600" },
  flagged: { label: "Flagged", icon: Flag, cls: "text-red-600" },
};

export function ResultsTab({ state, update, patchCandidate, screening, rescreen, goResumes, goPublish }: Props) {
  const [emailFor, setEmailFor] = useState<{ c: Candidate; kind: "invite" | "clarify" | "reject" } | null>(null);
  const [brief, setBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  const all = state.candidates;
  const done = all.filter((c) => c.status === "done");
  const mixed = done.some((c) => c.engine === "live") && done.some((c) => c.engine === "demo");
  const needsRun = all.filter((c) => c.status !== "done" || c.stale);
  const byBucket = (b: Bucket) =>
    done.filter((c) => effectiveBucket(c) === b).sort((a, z) => (z.score ?? 0) - (a.score ?? 0));

  async function makeBrief() {
    if (!state.rubric) return;
    setBriefLoading(true);
    try {
      const top = byBucket("shortlist").slice(0, 3);
      const out = await api<{ brief: string }>("/api/brief", { top, rubric: state.rubric, forceDemo: state.forceDemo });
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
      rows.push([c.name ?? "", c.email ?? "", effectiveBucket(c) ?? "", String(c.score ?? ""), c.headline ?? "", c.bucketReason ?? ""]);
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
      <Card className="mx-auto max-w-lg p-8 text-center">
        <p className="text-stone-600">No resumes yet.</p>
        <Button className="mt-3" onClick={goResumes}>
          Add resumes
        </Button>
      </Card>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {state.rubric?.roleTitle ?? "Results"}{" "}
            <span className="font-normal text-stone-500">
              {done.length} of {all.length} screened
            </span>
          </h2>
          {screening && (
            <p className="flex items-center gap-2 text-sm text-stone-500">
              <Spinner /> Screening in progress. Cards appear as they finish.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {needsRun.length > 0 && !screening && (
            <Button variant="outline" onClick={() => rescreen()}>
              <RefreshCw size={15} /> {needsRun.some((c) => c.stale) ? "Re-run for new criteria" : `Screen ${needsRun.length} remaining`}
            </Button>
          )}
          {done.length > 0 && !screening && (
            <Button variant="ghost" onClick={() => rescreen(done.map((c) => c.id))}>
              <RefreshCw size={15} /> Re-run all
            </Button>
          )}
          <Button variant="outline" onClick={exportCsv} disabled={done.length === 0}>
            <Download size={15} /> Export CSV
          </Button>
        </div>
      </div>

      {all.some((c) => c.status === "screening" || c.status === "pending" || c.status === "error") && (
        <Card className="p-3">
          <ul className="flex flex-wrap gap-2 text-sm">
            {all
              .filter((c) => c.status !== "done")
              .map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-lg bg-stone-50 px-2.5 py-1.5">
                  {c.status === "screening" && <Spinner />}
                  <span className="max-w-48 truncate">{c.fileName ?? c.text.split("\n")[0].slice(0, 30)}</span>
                  {c.status === "error" && (
                    <>
                      <span className="text-red-700">{c.error}</span>
                      <button className="underline" onClick={() => rescreen([c.id])}>
                        Retry
                      </button>
                    </>
                  )}
                  {c.status === "pending" && <span className="text-stone-400">waiting</span>}
                </li>
              ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {BUCKETS.map((b) => {
          const list = byBucket(b.id);
          return (
            <div key={b.id} className="min-w-0">
              <div className={clsx("mb-2 flex items-center justify-between rounded-lg px-3 py-2 text-white", b.head)}>
                <span className="font-semibold">{b.title}</span>
                <span className="text-sm opacity-90">
                  {list.length} · {b.blurb}
                </span>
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
                  />
                ))}
                {list.length === 0 && (
                  <p className="rounded-lg border border-dashed border-stone-300 p-4 text-center text-sm text-stone-400">
                    Nobody here
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {byBucket("shortlist").length > 0 && (
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <FileText size={16} /> Hiring manager brief
              </h3>
              <p className="text-sm text-stone-500">One paragraph on why the top {Math.min(3, byBucket("shortlist").length)} made the cut.</p>
            </div>
            <Button onClick={makeBrief} disabled={briefLoading}>
              {briefLoading && <Spinner />} {brief ? "Regenerate" : "Generate brief"}
            </Button>
          </div>
          {brief && (
            <div className="mt-3">
              <textarea className={clsx(inputCls, "h-32")} value={brief} onChange={(e) => setBrief(e.target.value)} aria-label="Hiring manager brief" />
              <Button variant="outline" className="mt-2" onClick={() => copyText(brief)}>
                Copy brief
              </Button>
            </div>
          )}
        </Card>
      )}

      {done.length > 0 && (
        <div className="flex justify-end">
          <Button variant="outline" onClick={goPublish}>
            Next: publish the job posting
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
}: {
  c: Candidate;
  rank?: number;
  showEngine: boolean;
  onMove: (b: Bucket) => void;
  onEmail: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ev = c.evidence ?? [];
  const bucket = effectiveBucket(c) ?? "maybe";
  const strengths = ev.filter((e) => e.type !== "red_flag" && e.status === "met").sort((a, b) => b.weight - a.weight);
  const gaps = ev.filter((e) => e.type === "must" && e.status !== "met");
  const flags = ev.filter((e) => e.status === "flagged");
  const unverified = ev.filter((e) => e.quote && !e.quoteVerified).length;

  return (
    <Card className="overflow-hidden">
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="truncate font-semibold">
              {rank && <span className="mr-1.5 text-stone-400">#{rank}</span>}
              {c.name}
            </h4>
            <p className="truncate text-xs text-stone-500">
              {c.headline}
              {c.yearsExperience ? ` · ${c.yearsExperience} yrs` : ""}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xl font-semibold tabular-nums">{c.score}</div>
            <div className="text-[10px] uppercase tracking-wide text-stone-400">match</div>
          </div>
        </div>

        <p className="mt-2 text-sm text-stone-700">{c.bucketReason}</p>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {strengths.slice(0, 3).map((s) => (
            <Chip key={s.criterionId} tone="green">
              <CheckCircle2 size={12} /> {short(s.label)}
            </Chip>
          ))}
          {gaps.map((g) => (
            <Chip key={g.criterionId} tone={g.status === "missing" ? "red" : "amber"}>
              <AlertTriangle size={12} /> {short(g.label)}: {STATUS_META[g.status].label.toLowerCase()}
            </Chip>
          ))}
          {flags.map((f) => (
            <Chip key={f.criterionId} tone="red">
              <Flag size={12} /> {short(f.label)}
            </Chip>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <ChevronDown size={15} className={clsx("transition", open && "rotate-180")} /> Evidence
          </Button>
          <Button variant="outline" size="sm" onClick={onEmail}>
            <Mail size={14} /> {bucket === "shortlist" ? "Invite" : bucket === "maybe" ? "Ask" : "Reject"}
          </Button>
          <select
            aria-label={`Move ${c.name}`}
            className="ml-auto rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[13px]"
            value={bucket}
            onChange={(e) => onMove(e.target.value as Bucket)}
          >
            <option value="shortlist">Move: Shortlist</option>
            <option value="maybe">Move: Maybe</option>
            <option value="archive">Move: Archive</option>
          </select>
        </div>
        {c.override && c.override !== c.bucket && (
          <p className="mt-1.5 text-xs text-stone-500">Moved by you from {c.bucket}.</p>
        )}
        {showEngine && c.engine === "demo" && <p className="mt-1.5 text-[11px] text-amber-700">Scored by the demo engine (live AI unavailable for this one)</p>}
      </div>

      {open && (
        <div className="border-t border-stone-100 bg-stone-50/60 p-3.5">
          <p className="mb-3 text-sm text-stone-700">{c.summary}</p>
          <ul className="space-y-3">
            {ev.map((e) => (
              <EvidenceRow key={e.criterionId} e={e} />
            ))}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500">
            <ShieldCheck size={13} />
            {unverified === 0
              ? "Every quote above was found verbatim in the resume."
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
    <li className="text-sm">
      <div className="flex items-start gap-2">
        <m.icon size={16} className={clsx("mt-0.5 shrink-0", quiet ? "text-stone-300" : m.cls)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="font-medium">{e.label}</span>
            <span className={clsx("text-xs", quiet ? "text-stone-400" : m.cls)}>
              {quiet ? "None found" : m.label}
            </span>
            <span className="text-[10px] uppercase text-stone-400">
              {e.type === "must" ? "must" : e.type === "nice" ? "nice" : "red flag"}
            </span>
          </div>
          {e.quote && (
            <blockquote
              className={clsx(
                "mt-1 border-l-2 pl-2.5 text-[13px] italic text-stone-600",
                e.quoteVerified ? "border-emerald-500" : "border-stone-300"
              )}
            >
              &ldquo;{e.quote}&rdquo;
              {e.quoteVerified && <span className="ml-1.5 not-italic text-[11px] text-emerald-700">verified in resume</span>}
            </blockquote>
          )}
          {!quiet && <p className="mt-0.5 text-xs text-stone-500">{e.note}</p>}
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
    <div className="fixed inset-0 z-20 grid place-items-center bg-stone-900/40 p-4" role="dialog" aria-modal="true" aria-label="Draft email">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold">Email to {candidate.name}</h3>
            <p className="text-xs text-stone-500">{candidate.email ?? "No email found in the resume"}</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-stone-500 hover:bg-stone-100" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="mb-3 flex gap-1.5">
          {(["invite", "clarify", "reject"] as const).map((k) => (
            <button
              key={k}
              onClick={() => {
                if (k === kind) return;
                setLoading(true);
                setKind(k);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-sm",
                kind === k ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              )}
            >
              {k === "invite" ? "Interview invite" : k === "clarify" ? "Clarifying question" : "Rejection"}
            </button>
          ))}
        </div>
        {loading || !email ? (
          <div className="grid h-48 place-items-center text-stone-500">
            <Spinner />
          </div>
        ) : (
          <div className="space-y-2">
            <input
              className={inputCls}
              value={email.subject}
              aria-label="Subject"
              onChange={(e) => setEmail({ ...email, subject: e.target.value })}
            />
            <textarea
              className={clsx(inputCls, "h-64")}
              value={email.body}
              aria-label="Body"
              onChange={(e) => setEmail({ ...email, body: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="w-44 rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
                value={state.sender}
                aria-label="Sign-off name"
                onChange={(e) => onUpdateSender(e.target.value)}
              />
              <span className="text-xs text-stone-400">sign-off (regenerate after changing)</span>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                onClick={async () => {
                  setCopied(await copyText(`Subject: ${email.subject}\n\n${email.body}`));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied" : "Copy email"}
              </Button>
              <a
                href={mailto}
                className="inline-flex items-center rounded-lg border border-stone-300 px-3.5 py-2 text-sm font-medium hover:bg-stone-50"
              >
                Open in mail app
              </a>
            </div>
            <p className="text-xs text-stone-400">Nothing is sent automatically. You review and send it yourself.</p>
          </div>
        )}
      </div>
    </div>
  );
}
