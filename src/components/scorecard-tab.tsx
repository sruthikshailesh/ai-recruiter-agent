"use client";
import { useState } from "react";
import { ArrowRight, ListChecks, Plus, Sparkles, Trash2 } from "lucide-react";
import clsx from "clsx";
import { api, type AppState } from "@/lib/store";
import { SAMPLE_JD } from "@/lib/sample";
import type { Criterion, CriterionType, Rubric } from "@/lib/schemas";
import { Button, Card, Chip, Field, Spinner, inputBase, inputCls } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  setRubric: (r: Rubric, engine?: "live" | "demo") => void;
  goNext: () => void;
};

const GROUPS: { type: CriterionType; title: string; blurb: string; tone: string }[] = [
  { type: "must", title: "Must-haves", blurb: "A clear miss here pushes a candidate toward Archive.", tone: "border-l-teal-700" },
  { type: "nice", title: "Nice-to-haves", blurb: "Add to the score but never block a candidate.", tone: "border-l-stone-400" },
  { type: "red_flag", title: "Red flags", blurb: "Each flag found costs 10 points and blocks the shortlist.", tone: "border-l-red-500" },
];

export function ScorecardTab({ state, update, setRubric, goNext }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rubric = state.rubric;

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

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card className="h-fit p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Job description</h2>
          <Button variant="ghost" onClick={() => update((s) => ({ ...s, jd: SAMPLE_JD }))}>
            Load sample JD
          </Button>
        </div>
        <textarea
          className={clsx(inputCls, "h-80 resize-y font-mono text-[13px] leading-relaxed")}
          placeholder="Paste the job description here..."
          value={state.jd}
          onChange={(e) => update((s) => ({ ...s, jd: e.target.value }))}
          aria-label="Job description"
        />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={generate} disabled={loading || state.jd.trim().length < 20}>
            {loading ? <Spinner /> : <Sparkles size={16} />}
            {rubric ? "Regenerate scorecard" : "Build scorecard"}
          </Button>
          {rubric && state.rubricEngine && (
            <Chip tone={state.rubricEngine === "live" ? "green" : "amber"}>
              {state.rubricEngine === "live" ? "Built by AI" : "Built by demo engine"}
            </Chip>
          )}
        </div>
        {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
        {notice && <p className="mt-2 text-sm text-amber-700">{notice}</p>}
        <p className="mt-3 text-xs text-stone-500">
          The agent does not score anyone yet. It first drafts a scorecard you can edit, so every later decision follows
          criteria you approved.
        </p>
      </Card>

      <div className="space-y-4">
        {!rubric ? (
          <Card className="grid h-full min-h-64 place-items-center p-8 text-center text-sm text-stone-500">
            <div>
              <ListChecks className="mx-auto mb-2 text-stone-400" />
              Your editable scorecard appears here: must-haves, nice-to-haves, experience level and red flags.
            </div>
          </Card>
        ) : (
          <>
            <Card className="grid gap-3 p-4 sm:grid-cols-2">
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

            {GROUPS.map((g) => {
              const items = rubric.criteria.filter((c) => c.type === g.type);
              return (
                <Card key={g.type} className={clsx("border-l-4 p-4", g.tone)}>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{g.title}</h3>
                      <p className="text-xs text-stone-500">{g.blurb}</p>
                    </div>
                    <Button variant="outline" onClick={() => add(g.type)}>
                      <Plus size={15} /> Add
                    </Button>
                  </div>
                  <ul className="space-y-3">
                    {items.map((c) => (
                      <li key={c.id} className="rounded-lg bg-stone-50 p-3">
                        <div className="flex flex-wrap gap-2">
                          <input
                            className={clsx(inputBase, "min-w-56 flex-1")}
                            value={c.label}
                            aria-label="Criterion"
                            onChange={(e) => patch(c.id, { label: e.target.value })}
                          />
                          <select
                            className={clsx(inputBase, "w-28 shrink-0")}
                            aria-label="Weight"
                            value={c.weight}
                            onChange={(e) => patch(c.id, { weight: Number(e.target.value) })}
                          >
                            {[1, 2, 3, 4, 5].map((w) => (
                              <option key={w} value={w}>
                                Weight {w}
                              </option>
                            ))}
                          </select>
                          <select
                            className={clsx(inputBase, "w-36 shrink-0")}
                            aria-label="Type"
                            value={c.type}
                            onChange={(e) => patch(c.id, { type: e.target.value as CriterionType })}
                          >
                            <option value="must">Must-have</option>
                            <option value="nice">Nice-to-have</option>
                            <option value="red_flag">Red flag</option>
                          </select>
                          <Button variant="danger" onClick={() => remove(c.id)} aria-label="Remove criterion">
                            <Trash2 size={15} />
                          </Button>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                          <span>Looks for:</span>
                          <input
                            className="min-w-48 flex-1 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                            aria-label="Keywords"
                            value={c.keywords.join(", ")}
                            placeholder={c.minYears ? "(experience is read from years)" : "comma-separated terms"}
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
                            <label className="flex items-center gap-1">
                              Min years
                              <input
                                type="number"
                                min={0}
                                className="w-14 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                                value={c.minYears}
                                onChange={(e) => patch(c.id, { minYears: Number(e.target.value) })}
                              />
                            </label>
                          )}
                        </div>
                      </li>
                    ))}
                    {items.length === 0 && <li className="text-sm text-stone-400">None. Add one if it matters for this role.</li>}
                  </ul>
                </Card>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-md text-xs text-stone-500">
                Changing weights or types re-scores everyone instantly. Adding a criterion or editing keywords needs a
                re-run on the Results tab.
              </p>
              <Button onClick={goNext}>
                Continue to resumes <ArrowRight size={16} />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
