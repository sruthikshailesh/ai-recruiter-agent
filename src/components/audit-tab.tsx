"use client";
import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSearch,
  FileText,
  Link2,
  MessageSquareQuote,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from "lucide-react";
import clsx from "clsx";
import type { AppState } from "@/lib/store";
import type { Candidate } from "@/lib/schemas";
import {
  ROLE_LEVEL_META,
  inferRoleLevel,
  runResumeAudit,
  type RoleLevel,
  type Severity,
} from "@/lib/resume-audit";
import { Button, Card, Chip, StatWidget, copyText } from "./ui";

type Props = {
  state: AppState;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  goResumes: () => void;
  goScorecard: () => void;
};

type SubView = "overview" | "ats" | "alignment" | "bullets";

const SEVERITY_META: Record<
  Severity,
  { label: string; tone: "red" | "amber" | "slate"; dot: string; ring: string; icon: typeof AlertOctagon }
> = {
  critical: {
    label: "Critical",
    tone: "red",
    dot: "bg-rose-500",
    ring: "ring-rose-500/20",
    icon: AlertOctagon,
  },
  high: {
    label: "High-impact",
    tone: "amber",
    dot: "bg-amber-500",
    ring: "ring-amber-500/20",
    icon: AlertTriangle,
  },
  polish: {
    label: "Polish",
    tone: "slate",
    dot: "bg-slate-400",
    ring: "ring-slate-900/[0.06]",
    icon: Wrench,
  },
};

export function AuditTab({ state, selectedId, onSelectId, goResumes, goScorecard }: Props) {
  const [subView, setSubView] = useState<SubView>("overview");
  const [levelOverride, setLevelOverride] = useState<RoleLevel | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sevFilter, setSevFilter] = useState<Severity | "all">("all");

  const candidates = state.candidates;
  const active: Candidate | null =
    candidates.find((c) => c.id === selectedId) ?? candidates[0] ?? null;

  const autoLevel = useMemo(() => inferRoleLevel(state.rubric), [state.rubric]);
  const roleLevel = levelOverride ?? autoLevel;

  const report = useMemo(() => {
    if (!active) return null;
    return runResumeAudit(active, state.rubric, roleLevel);
  }, [active, state.rubric, roleLevel]);

  async function handleCopy(id: string, text: string) {
    if (await copyText(text)) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  }

  if (!active || !report) {
    return (
      <Card tone="strong" className="mx-auto max-w-xl p-10 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-white/90 bg-white/70 text-teal-700 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.14)]">
          <FileSearch size={21} />
        </div>
        <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-slate-900">
          Deep Resume Audit Lab
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
          Add one or more resumes to simulate ATS parsing, detect unshown vs. missing skills, flag
          weak passive bullets, and get honesty-guarded Before → After rewrites.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button onClick={goResumes}>
            Add resumes <ArrowRight size={15} />
          </Button>
          {!state.rubric && (
            <Button variant="outline" onClick={goScorecard}>
              Build scorecard first
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const labelFor = (c: Candidate) =>
    c.name ?? c.fileName ?? c.text.split("\n")[0].slice(0, 34);

  const exportAuditMarkdown = () => {
    const lines: string[] = [
      `# Resume Audit: ${labelFor(active)}`,
      `Role calibration: ${ROLE_LEVEL_META[roleLevel].label} · ${report.wordCount} words (~${report.estPages}p)`,
      `Summary: ${report.counts.critical} critical · ${report.counts.high} high-impact · ${report.counts.polish} polish`,
      "",
      "## Prioritized Fixes",
      ...report.findings.map((f) => `- **[${SEVERITY_META[f.severity].label}]** ${f.title} — ${f.fix}`),
    ];
    if (report.alignment.length > 0) {
      lines.push("", "## JD Alignment");
      for (const a of report.alignment) {
        lines.push(`- **${a.label}** (${a.type}): ${a.state} — ${a.suggestion}`);
      }
    }
    return lines.join("\n");
  };

  const filteredFindings =
    sevFilter === "all" ? report.findings : report.findings.filter((f) => f.severity === sevFilter);

  const subTabs: { id: SubView; label: string; icon: typeof Eye; badge?: number }[] = [
    { id: "overview", label: "Prioritized Fixes", icon: AlertOctagon, badge: report.findings.length },
    { id: "ats", label: "ATS & Parsing", icon: Eye, badge: report.atsTraps.length || undefined },
    {
      id: "alignment",
      label: "JD Alignment",
      icon: SlidersHorizontal,
      badge: report.alignment.length || undefined,
    },
    {
      id: "bullets",
      label: "Impact & Rewrites",
      icon: MessageSquareQuote,
      badge: report.bullets.length || undefined,
    },
  ];

  const demonstrated = report.alignment.filter((a) => a.state === "demonstrated").length;
  const unshown = report.alignment.filter((a) => a.state === "unshown").length;
  const missing = report.alignment.filter((a) => a.state === "missing").length;

  return (
    <div className="space-y-5">
      {/* Control Toolbar: Candidate selector + Role-level calibration */}
      <Card tone="strong" className="flex flex-wrap items-end justify-between gap-4 p-5">
        <div className="flex flex-wrap items-end gap-3.5">
          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.07em] text-slate-500">
              Candidate under audit
            </span>
            <select
              className="glass-well min-w-56 cursor-pointer rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-900"
              value={active.id}
              onChange={(e) => onSelectId(e.target.value)}
              aria-label="Select candidate to audit"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {labelFor(c)}
                  {c.score !== undefined ? ` — ${c.score}/100` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.07em] text-slate-500">
              Role-level calibration
            </span>
            <select
              className="glass-well cursor-pointer rounded-xl px-3.5 py-2 text-[13.5px] font-medium text-slate-800"
              value={roleLevel}
              onChange={(e) => setLevelOverride(e.target.value as RoleLevel)}
              aria-label="Role-level calibration"
            >
              {(Object.keys(ROLE_LEVEL_META) as RoleLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {ROLE_LEVEL_META[lvl].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-2xl border border-teal-600/20 bg-teal-500/[0.08] px-3.5 py-2 text-[12px] text-teal-900">
            <ShieldCheck size={15} className="shrink-0 text-teal-700" />
            <span>
              <strong className="font-semibold">Honesty guardrail:</strong> zero invented metrics.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleCopy("audit-md", exportAuditMarkdown())}
          >
            {copiedId === "audit-md" ? <Check size={13.5} /> : <Copy size={13.5} />}
            {copiedId === "audit-md" ? "Copied report" : "Copy audit"}
          </Button>
        </div>
      </Card>

      {/* Role expectation note */}
      <div className="glass-tile flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-[12.5px] text-slate-600">
        <span>
          <span className="font-semibold text-slate-800">{ROLE_LEVEL_META[roleLevel].label}:</span>{" "}
          {ROLE_LEVEL_META[roleLevel].expectation}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-slate-500">
          {report.wordCount} words · ~{report.estPages}p (target {report.targetPages}p)
        </span>
      </div>

      {/* KPI Bento Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatWidget
          label="Critical"
          value={report.counts.critical}
          hint="blockers"
          accent="rose"
        />
        <StatWidget
          label="High-impact"
          value={report.counts.high}
          hint="strong gains"
          accent="amber"
        />
        <StatWidget
          label="Polish"
          value={report.counts.polish}
          hint="refinements"
          accent="slate"
        />
        <StatWidget
          label="Credibility"
          value={`${report.credibility.quantifiedCount}/${report.credibility.totalBullets}`}
          hint="quantified bullets"
          accent="teal"
        />
      </div>

      {/* Sub-stage Glass Segmented Switcher */}
      <div className="flex flex-wrap items-center gap-1 rounded-[18px] border border-slate-900/[0.05] bg-slate-900/[0.04] p-1.5 backdrop-blur-md">
        {subTabs.map((t) => {
          const isActive = subView === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubView(t.id)}
              className={clsx(
                "flex cursor-pointer items-center gap-2 rounded-[13px] px-3.5 py-2 text-[13px] font-medium transition-all duration-150",
                isActive
                  ? "glass-pill-active text-slate-950"
                  : "text-slate-600 hover:bg-white/45 hover:text-slate-900"
              )}
            >
              <t.icon size={14} className={isActive ? "text-teal-700" : "text-slate-400"} />
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span
                  className={clsx(
                    "rounded-full px-1.5 py-[1px] font-mono text-[10.5px] tabular-nums",
                    isActive
                      ? "bg-teal-600/12 text-teal-800"
                      : "bg-slate-900/[0.06] text-slate-600"
                  )}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* STAGE 4: Prioritized Fixes Overview */}
      {subView === "overview" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "critical", "high", "polish"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSevFilter(s)}
                  className={clsx(
                    "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition",
                    sevFilter === s
                      ? "bg-slate-900 text-white shadow-sm"
                      : "border border-white/80 bg-white/55 text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  )}
                >
                  {s === "all"
                    ? `All (${report.findings.length})`
                    : s === "critical"
                      ? `Critical (${report.counts.critical})`
                      : s === "high"
                        ? `High-impact (${report.counts.high})`
                        : `Polish (${report.counts.polish})`}
                </button>
              ))}
            </div>
            {report.cliches.length > 0 && (
              <Chip tone="amber">
                <Sparkles size={11.5} />
                {report.cliches.length} cliché{report.cliches.length > 1 ? "s" : ""} spotted
              </Chip>
            )}
          </div>

          {filteredFindings.length === 0 ? (
            <Card className="p-8 text-center">
              <CheckCircle2 className="mx-auto mb-2 text-teal-600" size={24} />
              <p className="text-[14.5px] font-semibold text-slate-900">
                No issues in this severity bucket
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                Switch tabs to inspect raw ATS output, skill alignment, or bullet coaching.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredFindings.map((f) => {
                const meta = SEVERITY_META[f.severity];
                return (
                  <Card key={f.id} className={clsx("p-4 sm:p-5 ring-1", meta.ring)}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <span
                          className={clsx(
                            "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                            f.severity === "critical"
                              ? "bg-rose-500/12 text-rose-700"
                              : f.severity === "high"
                                ? "bg-amber-500/14 text-amber-800"
                                : "bg-slate-900/[0.06] text-slate-600"
                          )}
                        >
                          <meta.icon size={16} />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-slate-900">
                              {f.title}
                            </h3>
                            <Chip tone={meta.tone}>{meta.label}</Chip>
                            <span className="rounded bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-slate-500">
                              {f.stage}
                            </span>
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                            {f.detail}
                          </p>
                          {f.excerpt && (
                            <blockquote className="mt-2 rounded-r-lg border-l-2 border-amber-500/60 bg-white/55 px-3 py-1.5 text-[12.5px] italic text-slate-700">
                              &ldquo;{f.excerpt}&rdquo;
                            </blockquote>
                          )}
                          <p className="mt-2.5 rounded-xl bg-white/55 px-3 py-2 text-[12.5px] text-slate-800 ring-1 ring-slate-900/[0.045]">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-teal-700">
                              Fix{" "}
                            </span>
                            {f.fix}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Credibility checklist strip */}
          <Card tone="subtle" className="grid gap-3 p-4 sm:grid-cols-3">
            {[
              {
                label: "Tech specificity",
                ok: report.credibility.hasTechSpecificity,
                meta: `${report.credibility.techCount} concrete tools detected`,
              },
              {
                label: "Quantified outcomes",
                ok: report.credibility.hasQuantifiedBullets,
                meta: `${report.credibility.quantifiedCount} of ${report.credibility.totalBullets} bullets`,
              },
              {
                label: "Verifiable links",
                ok: report.credibility.hasVerifiableLinks,
                meta: report.credibility.hasVerifiableLinks ? "GitHub / portfolio found" : "Missing live work URL",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-2.5 rounded-2xl border border-white/75 bg-white/45 px-3.5 py-3"
              >
                {item.ok ? (
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-teal-600" />
                ) : (
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                )}
                <div>
                  <div className="text-[13px] font-semibold text-slate-900">{item.label}</div>
                  <div className="text-[11.5px] text-slate-500">{item.meta}</div>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* STAGE 1: Structural & ATS Parsing Simulation */}
      {subView === "ats" && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {/* Raw extracted ATS text view */}
          <Card tone="strong" className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.07em] text-teal-700">
                  Parser simulation
                </p>
                <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-slate-900">
                  Raw text an ATS sees
                </h3>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopy("raw", report.rawText)}
              >
                {copiedId === "raw" ? <Check size={13.5} /> : <Copy size={13.5} />}
                {copiedId === "raw" ? "Copied" : "Copy text"}
              </Button>
            </div>
            <div className="glass-well glass-scroll max-h-[30rem] overflow-auto rounded-2xl p-4 font-mono text-[12px] leading-[1.7] text-slate-800">
              {report.rawText.split(/\r?\n/).map((line, i) => (
                <div key={i} className="flex gap-3">
                  <span className="w-7 shrink-0 select-none text-right text-slate-400">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre-wrap break-words">{line || " "}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Right rail: Traps, Formatting, Sections, Links */}
          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-900">Layout traps</h3>
              {report.atsTraps.length === 0 ? (
                <p className="flex items-center gap-2 text-[13px] text-teal-800">
                  <CheckCircle2 size={15} className="text-teal-600" />
                  Clean single-column text stream detected.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.atsTraps.map((t, i) => (
                    <li
                      key={i}
                      className="rounded-2xl border border-white/80 bg-white/50 p-3 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{t.label}</span>
                        <Chip tone={SEVERITY_META[t.severity].tone}>
                          {SEVERITY_META[t.severity].label}
                        </Chip>
                      </div>
                      <p className="mt-1 text-slate-600">{t.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-900">
                Date consistency &amp; sections
              </h3>
              <div className="mb-3 rounded-xl border border-white/80 bg-white/50 px-3 py-2.5 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">Date formatting</span>
                  <Chip tone={report.dateConsistent ? "green" : "amber"}>
                    {report.dateConsistent ? "Consistent" : "Mixed"}
                  </Chip>
                </div>
                {report.dateFormats.length > 0 && (
                  <p className="mt-1 text-slate-500">
                    {report.dateFormats
                      .map((d) => `${d.kind} (${d.count})`)
                      .join(" · ")}
                  </p>
                )}
              </div>

              {report.sections.length > 0 && (
                <ul className="space-y-1.5 text-[12.5px]">
                  {report.sections.map((sec, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between rounded-xl bg-white/45 px-3 py-1.5 ring-1 ring-slate-900/[0.04]"
                    >
                      <span className="font-medium text-slate-800">{sec.found}</span>
                      {sec.status === "standard" ? (
                        <Chip tone="green">Standard</Chip>
                      ) : (
                        <Chip tone="amber">→ {sec.standard ?? "Rename"}</Chip>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                <Link2 size={15} className="text-slate-500" />
                Links &amp; contact check
              </h3>
              {report.links.length === 0 ? (
                <p className="text-[13px] text-rose-700">No email, phone, or URL detected.</p>
              ) : (
                <ul className="space-y-2">
                  {report.links.map((l, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-white/80 bg-white/50 px-3 py-2 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono font-medium text-slate-900">
                          {l.value}
                        </span>
                        <Chip tone={l.status === "clean" ? "green" : "amber"}>
                          {l.kind}
                        </Chip>
                      </div>
                      <p className="mt-1 text-slate-500">{l.note}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* STAGE 2: JD Alignment & Missing vs. Unshown Skills */}
      {subView === "alignment" && (
        <div className="space-y-4">
          {!state.rubric ? (
            <Card className="p-8 text-center">
              <FileText className="mx-auto mb-2 text-slate-400" />
              <p className="text-[14px] font-semibold text-slate-900">No target scorecard yet</p>
              <p className="mt-1 text-[13px] text-slate-500">
                Build a scorecard from the job description to compare demonstrated vs. unshown vs.
                missing skills.
              </p>
              <Button className="mt-4" size="sm" onClick={goScorecard}>
                Go to scorecard
              </Button>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <StatWidget
                  label="Demonstrated"
                  value={demonstrated}
                  hint="in bullets"
                  accent="teal"
                />
                <StatWidget
                  label="Unshown"
                  value={unshown}
                  hint="listed only"
                  accent="amber"
                />
                <StatWidget
                  label="Missing"
                  value={missing}
                  hint="no evidence"
                  accent="rose"
                />
              </div>

              <Card tone="strong" className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-slate-900">
                      Contextual skill match vs. {state.rubric.roleTitle}
                    </h3>
                    <p className="text-[12.5px] text-slate-500">
                      Separates hard requirements from nice-to-haves — and distinguishes skills you
                      actually lack from skills only buried in a Skills list.
                    </p>
                  </div>
                </div>

                <ul className="space-y-2.5">
                  {report.alignment.map((a) => (
                    <li
                      key={a.criterionId}
                      className="rounded-2xl border border-white/80 bg-white/55 p-4 ring-1 ring-slate-900/[0.045]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-slate-900">
                            {a.label}
                          </span>
                          <span className="rounded bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-slate-600">
                            {a.type === "must" ? "Hard req" : "Nice-to-have"} · W{a.weight}
                          </span>
                        </div>
                        <Chip
                          tone={
                            a.state === "demonstrated"
                              ? "green"
                              : a.state === "unshown"
                                ? "amber"
                                : "red"
                          }
                        >
                          {a.state === "demonstrated"
                            ? "Demonstrated"
                            : a.state === "unshown"
                              ? "Unshown (Skills only)"
                              : "Missing"}
                        </Chip>
                      </div>
                      {a.matchedTerms.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {a.matchedTerms.map((term) => (
                            <span
                              key={term}
                              className="rounded-md bg-teal-500/10 px-2 py-0.5 font-mono text-[11px] text-teal-900"
                            >
                              {term}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
                        {a.suggestion}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </div>
      )}

      {/* STAGE 3 & 4: Content & Impact Auditing + Side-by-Side Honest Rewrites */}
      {subView === "bullets" && (
        <div className="space-y-4">
          {report.cliches.length > 0 && (
            <Card className="p-5 ring-1 ring-amber-500/20">
              <h3 className="mb-2 text-[15px] font-semibold text-slate-900">
                Cliché &amp; fluff detector
              </h3>
              <p className="mb-3 text-[12.5px] text-slate-500">
                Recruiters skim past generic self-descriptions. Cut these and let concrete work
                speak for itself.
              </p>
              <div className="flex flex-wrap gap-2">
                {report.cliches.map((c, i) => (
                  <span
                    key={i}
                    className="rounded-full border border-amber-600/20 bg-amber-500/10 px-3 py-1 text-[12px] font-medium text-amber-900"
                    title={c.context}
                  >
                    &ldquo;{c.phrase}&rdquo;
                  </span>
                ))}
              </div>
            </Card>
          )}

          {report.bullets.length === 0 ? (
            <Card className="p-8 text-center text-[13.5px] text-slate-500">
              No structured experience bullets could be extracted from this text.
            </Card>
          ) : (
            <div className="space-y-3.5">
              {report.bullets.map((b) => (
                <Card key={b.id} tone="strong" className="p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.issues.length === 0 ? (
                        <Chip tone="green">
                          <CheckCircle2 size={11.5} /> Strong structure
                        </Chip>
                      ) : (
                        b.issues.map((issue) => (
                          <Chip
                            key={issue}
                            tone={issue === "passive" ? "red" : issue === "cliche" ? "amber" : "slate"}
                          >
                            {issue === "passive"
                              ? `Passive (${b.actionVerbFound ?? "weak lead"})`
                              : issue === "unquantified"
                                ? "Needs metric"
                                : issue === "cliche"
                                  ? "Cliché"
                                  : "Vague"}
                          </Chip>
                        ))
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(b.id, b.rewrite)}
                    >
                      {copiedId === b.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === b.id ? "Copied" : "Copy template"}
                    </Button>
                  </div>

                  {/* Side-by-side Before vs. After */}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-rose-500/15 bg-rose-500/[0.045] p-3.5">
                      <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-rose-700">
                        Before
                      </p>
                      <p className="text-[13px] leading-relaxed text-slate-800">{b.original}</p>
                    </div>
                    <div className="rounded-2xl border border-teal-600/20 bg-teal-500/[0.06] p-3.5">
                      <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-teal-800">
                        After (honest template)
                      </p>
                      <p className="text-[13px] leading-relaxed text-slate-900">{b.rewrite}</p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-white/55 px-3 py-2 text-[12px] text-slate-700 ring-1 ring-slate-900/[0.045]">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-amber-700">
                        Ask yourself:{" "}
                      </span>
                      {b.quantPrompt}
                    </div>
                    <div className="rounded-xl bg-white/55 px-3 py-2 text-[12px] text-slate-600 ring-1 ring-slate-900/[0.045]">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                        Why it&apos;s stronger:{" "}
                      </span>
                      {b.whyStronger}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
