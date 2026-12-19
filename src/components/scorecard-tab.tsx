"use client";
import { useState } from "react";
import {
  ArrowRight,
  FileText,
  Flag,
  Layers,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import clsx from "clsx";
import { api, type AppState } from "@/lib/store";
import { SAMPLE_JD } from "@/lib/sample";
import type { Criterion, CriterionType, Rubric } from "@/lib/schemas";
import { Button, Card, Chip, Field, Spinner, StatWidget, WeightMeter, inputBase, inputCls } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  setRubric: (r: Rubric, engine?: "live" | "demo") => void;
  goNext: () => void;
};

const GROUPS: {
  type: CriterionType;
  title: string;
  blurb: string;
  dot: string;
  ring: string;
  meterTone: "teal" | "slate" | "rose";
  chipTone: "teal" | "slate" | "red";
}[] = [
  {
    type: "must",
    title: "Must-haves",
    blurb: "A clear miss here pushes a candidate toward Archive.",
    dot: "bg-teal-600",
    ring: "ring-teal-600/15",
    meterTone: "teal",
    chipTone: "teal",
  },
  {
    type: "nice",
    title: "Nice-to-haves",
    blurb: "Add to the score without blocking strong generalists.",
    dot: "bg-slate-500",
    ring: "ring-slate-500/15",
    meterTone: "slate",
    chipTone: "slate",
  },
  {
    type: "red_flag",
    title: "Red flags",
    blurb: "Each flag found deducts 10 points and blocks the shortlist.",
    dot: "bg-rose-500",
    ring: "ring-rose-500/15",
    meterTone: "rose",
    chipTone: "red",
  },
];

export function ScorecardTab({ state, update, setRubric, goNext }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rubric = state.rubric;
  const charCount = state.jd.trim().length;
  const canGenerate = charCount >= 20;

  async function generate() {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const out = await api<{ rubric: Rubric; engine: "live" | "demo"; warning?: string }>("/api/rubric", {
        jd: state.jd,
        forceDemo: state.forceDemo,
      });
      setRubric(out.rubric, out.engine);
      setNotice(out.warning ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not build the scorecard.");
    } finally {
      setLoading(false);
    }
  }

  function patch(id: string, p: Partial<Criterion>) {
    if (!rubric) return;
    setRubric({ ...rubric, criteria: rubric.criteria.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  }

  function remove(id: string) {
    if (!rubric) return;
    setRubric({ ...rubric, criteria: rubric.criteria.filter((c) => c.id !== id) });
  }

  function add(type: CriterionType) {
    if (!rubric) return;
    const prefix = type === "must" ? "m" : type === "nice" ? "n" : "r";
    let i = rubric.criteria.length + 1;
    while (rubric.criteria.some((c) => c.id === `${prefix}${i}`)) i++;
    setRubric({
      ...rubric,
      criteria: [
        ...rubric.criteria,
        {
          id: `${prefix}${i}`,
          type,
          label: type === "red_flag" ? "New red flag" : "New requirement",
          weight: 3,
          keywords: [],
          minHits: type === "red_flag" ? 1 : undefined,
        },
      ],
    });
  }

  const mustCount = rubric?.criteria.filter((c) => c.type === "must").length ?? 0;
  const niceCount = rubric?.criteria.filter((c) => c.type === "nice").length ?? 0;
  const flagCount = rubric?.criteria.filter((c) => c.type === "red_flag").length ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2.05fr)_minmax(0,3fr)]">
      {/* Left column: Job description frosted slab */}
      <Card tone="strong" className="flex h-fit flex-col p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-teal-700">
              Source brief
            </p>
            <h2 className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] text-slate-900">
              Job description
            </h2>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => update((s) => ({ ...s, jd: SAMPLE_JD }))}
          >
            <FileText size={13.5} />
            Load sample
          </Button>
        </div>

        <div className="relative">
          <textarea
            className={clsx(
              inputCls,
              "glass-scroll h-[22rem] resize-y font-mono text-[12.5px] leading-[1.65]"
            )}
            placeholder="Paste the full role description, requirements, and context here..."
            value={state.jd}
            onChange={(e) => update((s) => ({ ...s, jd: e.target.value }))}
            aria-label="Job description"
          />
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-white/75 px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-500 ring-1 ring-slate-900/[0.06] backdrop-blur-sm">
            {charCount === 0 ? "empty" : `${charCount.toLocaleString()} chars`}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={generate} disabled={loading || !canGenerate}>
            {loading ? <Spinner /> : <SlidersHorizontal size={15} />}
            {loading
              ? "Drafting scorecard..."
              : rubric
                ? "Rebuild scorecard"
                : "Build scorecard"}
          </Button>
          {rubric && state.rubricEngine && (
            <Chip tone={state.rubricEngine === "live" ? "green" : "amber"}>
              <span
                className={clsx(
                  "h-1.5 w-1.5 rounded-full",
                  state.rubricEngine === "live" ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
              {state.rubricEngine === "live" ? "Live rubric" : "Offline rules"}
            </Chip>
          )}
        </div>

        {error && (
          <div
            className="mt-3 rounded-xl border border-rose-500/20 bg-rose-500/[0.08] px-3 py-2 text-[13px] text-rose-800"
            role="alert"
          >
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.1] px-3 py-2 text-[13px] text-amber-900">
            {notice}
          </div>
        )}

        <div className="mt-5 rounded-2xl border border-slate-900/[0.05] bg-white/40 px-3.5 py-3 text-[12px] leading-relaxed text-slate-600">
          No candidate is scored yet. Shortlist first drafts an editable rubric so every later
          decision traces back to criteria you signed off on.
        </div>
      </Card>

      {/* Right column: Blueprint preview OR live editable scorecard widgets */}
      <div className="space-y-4">
        {!rubric ? (
          <Card className="flex h-full min-h-[28rem] flex-col justify-between p-6 sm:p-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-slate-500">
                    Evaluation blueprint
                  </p>
                  <h3 className="mt-0.5 text-[18px] font-semibold tracking-[-0.025em] text-slate-900">
                    Your editable scorecard
                  </h3>
                </div>
                <Chip tone="slate">Awaiting JD</Chip>
              </div>
              <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-slate-600">
                Once you build the scorecard, this pane turns into weighted criteria you can edit,
                re-prioritize, and adjust before screening any resume.
              </p>

              {/* Frosted structural preview widgets (non-interactive schematic) */}
              <div className="mt-6 space-y-3" aria-hidden="true">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Must-haves", desc: "Hard requirements", dot: "bg-teal-500/80" },
                    { label: "Nice-to-haves", desc: "Bonus signals", dot: "bg-slate-400" },
                    { label: "Red flags", desc: "Risk penalties", dot: "bg-rose-400" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-white/75 bg-white/40 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 ring-slate-900/[0.04]"
                    >
                      <span className={clsx("inline-block h-2 w-2 rounded-full", item.dot)} />
                      <div className="mt-2 text-[12.5px] font-semibold text-slate-800">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500">{item.desc}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-2">
                  {[
                    { label: "Core domain proficiency", bars: 5, tone: "bg-teal-500/55", tag: "must" },
                    { label: "Relevant years of ownership", bars: 4, tone: "bg-teal-500/45", tag: "must" },
                    { label: "Adjacent ecosystem familiarity", bars: 3, tone: "bg-slate-400/55", tag: "nice" },
                    { label: "Role-specific risk indicators", bars: 3, tone: "bg-rose-400/60", tag: "flag" },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/35 px-4 py-3 ring-1 ring-slate-900/[0.035]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={clsx(
                            "rounded-md px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em]",
                            row.tag === "must"
                              ? "bg-teal-500/10 text-teal-800/80"
                              : row.tag === "flag"
                                ? "bg-rose-500/10 text-rose-800/80"
                                : "bg-slate-900/[0.05] text-slate-600/80"
                          )}
                        >
                          {row.tag}
                        </span>
                        <span className="truncate text-[13px] font-medium text-slate-600">
                          {row.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span
                            key={n}
                            className={clsx(
                              "h-2.5 w-2 rounded-[2.5px]",
                              n <= row.bars ? row.tone : "bg-slate-900/[0.07]"
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-4 text-[12px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Layers size={13.5} className="text-slate-400" />
                Paste a JD on the left or click <strong className="font-medium text-slate-700">Load sample</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.05em] text-slate-400">
                <Flag size={12} /> Editable weights 1–5
              </span>
            </div>
          </Card>
        ) : (
          <>
            {/* Compact Frosted KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatWidget label="Total" value={rubric.criteria.length} hint="criteria" accent="slate" />
              <StatWidget label="Must-have" value={mustCount} hint="core gates" accent="teal" />
              <StatWidget label="Nice-to-have" value={niceCount} hint="bonus pts" accent="amber" />
              <StatWidget label="Red flags" value={flagCount} hint="−10 pts ea" accent="rose" />
            </div>

            {/* Role Header Glass Card */}
            <Card tone="strong" className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Role title">
                <input
                  className={inputCls}
                  value={rubric.roleTitle}
                  onChange={(e) => setRubric({ ...rubric, roleTitle: e.target.value })}
                />
              </Field>
              <Field label="Experience level">
                <input
                  className={inputCls}
                  value={rubric.experienceLevel}
                  onChange={(e) => setRubric({ ...rubric, experienceLevel: e.target.value })}
                />
              </Field>
            </Card>

            {/* Criterion Group Glass Widgets */}
            {GROUPS.map((g) => {
              const items = rubric.criteria.filter((c) => c.type === g.type);
              return (
                <Card key={g.type} className={clsx("p-5 ring-1", g.ring)}>
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className={clsx("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", g.dot)} />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                            {g.title}
                          </h3>
                          <span className="rounded-full bg-slate-900/[0.06] px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-slate-600">
                            {items.length}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12px] text-slate-500">{g.blurb}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => add(g.type)}>
                      <Plus size={14} /> Add
                    </Button>
                  </div>

                  <ul className="space-y-2.5">
                    {items.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-2xl border border-white/80 bg-white/50 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] ring-1 ring-slate-900/[0.045] transition hover:bg-white/65"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            className={clsx(inputBase, "min-w-48 flex-1 font-medium")}
                            value={c.label}
                            aria-label="Criterion"
                            onChange={(e) => patch(c.id, { label: e.target.value })}
                          />
                          <WeightMeter
                            value={c.weight}
                            tone={g.meterTone}
                            onChange={(w) => patch(c.id, { weight: w })}
                          />
                          <select
                            className={clsx(inputBase, "w-32 shrink-0 cursor-pointer text-[13px]")}
                            aria-label="Type"
                            value={c.type}
                            onChange={(e) => patch(c.id, { type: e.target.value as CriterionType })}
                          >
                            <option value="must">Must-have</option>
                            <option value="nice">Nice-to-have</option>
                            <option value="red_flag">Red flag</option>
                          </select>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => remove(c.id)}
                            aria-label="Remove criterion"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-slate-400">
                            Signals
                          </span>
                          <input
                            className="glass-well min-w-44 flex-1 rounded-lg px-2.5 py-1 text-[12px] text-slate-700 placeholder:text-slate-400"
                            aria-label="Keywords"
                            value={c.keywords.join(", ")}
                            placeholder={
                              c.minYears ? "(experience is read from years)" : "comma-separated terms"
                            }
                            onChange={(e) =>
                              patch(c.id, {
                                keywords: e.target.value
                                  .split(",")
                                  .map((k) => k.trim().toLowerCase())
                                  .filter(Boolean),
                              })
                            }
                          />
                          {c.minYears !== undefined && (
                            <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/60 px-2 py-1 ring-1 ring-slate-900/[0.06]">
                              <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-slate-500">
                                Min yrs
                              </span>
                              <input
                                type="number"
                                min={0}
                                className="w-12 rounded-md border border-slate-900/10 bg-white/85 px-1.5 py-0.5 text-center font-mono text-xs text-slate-900"
                                value={c.minYears}
                                onChange={(e) => patch(c.id, { minYears: Number(e.target.value) })}
                              />
                            </label>
                          )}
                        </div>
                      </li>
                    ))}
                    {items.length === 0 && (
                      <li className="flex items-center gap-2 rounded-2xl border border-dashed border-slate-900/10 bg-white/25 px-4 py-3 text-[13px] text-slate-500">
                        {g.type === "red_flag" && <ShieldAlert size={14} className="text-slate-400" />}
                        None configured. Add one if it matters for this role.
                      </li>
                    )}
                  </ul>
                </Card>
              );
            })}

            {/* Action Bar */}
            <Card tone="subtle" className="flex flex-wrap items-center justify-between gap-4 p-4">
              <p className="max-w-md text-[12px] leading-relaxed text-slate-600">
                Weight or type changes re-score everyone instantly. New criteria or edited keywords
                require a quick re-run on Results.
              </p>
              <Button variant="accent" onClick={goNext}>
                Continue to resumes
                <ArrowRight size={15} />
              </Button>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
