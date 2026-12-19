"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, FileText, ListChecks, Megaphone, Users, Cpu } from "lucide-react";
import clsx from "clsx";
import { api, useAppState } from "@/lib/store";
import { applyEvaluation, rescoreCandidate } from "@/lib/scoring";
import type { Candidate, RawEvaluation, Rubric } from "@/lib/schemas";
import { ScorecardTab } from "./scorecard-tab";
import { ResumesTab } from "./resumes-tab";
import { ResultsTab } from "./results-tab";
import { PublishTab } from "./publish-tab";

type Tab = "scorecard" | "resumes" | "results" | "publish";

export function App() {
  const [state, update, hydrated] = useAppState();
  const [tab, setTab] = useState<Tab>("scorecard");
  const [status, setStatus] = useState<{ live: boolean; model: string | null } | null>(null);
  const [screening, setScreening] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ live: false, model: null }));
  }, []);

  const setRubric = useCallback(
    (rubric: Rubric, engine?: "live" | "demo") =>
      update((s) => ({
        ...s,
        rubric,
        rubricEngine: engine ?? s.rubricEngine,
        candidates: s.candidates.map((c) => rescoreCandidate(c, rubric)),
      })),
    [update]
  );

  const patchCandidate = useCallback(
    (id: string, fn: (c: Candidate) => Candidate) =>
      update((s) => ({ ...s, candidates: s.candidates.map((c) => (c.id === id ? fn(c) : c)) })),
    [update]
  );

  /** Screen all pending/errored/stale candidates, four at a time. */
  const runScreening = useCallback(
    async (onlyIds?: string[]) => {
      const rubric = stateRef.current.rubric;
      if (!rubric) return;
      const queue = stateRef.current.candidates
        .filter((c) => (onlyIds ? onlyIds.includes(c.id) : c.status !== "done" || c.stale))
        .map((c) => c.id);
      if (!queue.length) return;
      setScreening(true);
      queue.forEach((id) => patchCandidate(id, (c) => ({ ...c, status: "screening", error: undefined })));

      const worker = async () => {
        for (;;) {
          const id = queue.shift();
          if (!id) return;
          const cand = stateRef.current.candidates.find((c) => c.id === id);
          if (!cand) continue;
          try {
            let out: { raw: RawEvaluation; engine: "live" | "demo" } | null = null;
            // The free AI Studio tier rate-limits bursts: back off and retry, then fall back to the demo engine.
            for (let attempt = 0; attempt < 4 && !out; attempt++) {
              try {
                out = await api("/api/screen", { text: cand.text, rubric, forceDemo: stateRef.current.forceDemo });
              } catch (e) {
                if (!(e instanceof Error) || e.message !== "rate_limited") throw e;
                await new Promise((r) => setTimeout(r, 7000 * (attempt + 1)));
              }
            }
            out ??= await api("/api/screen", { text: cand.text, rubric, forceDemo: true });
            const result = out!;
            patchCandidate(id, (c) => ({ ...applyEvaluation(c, result.raw, rubric, result.engine), stale: false }));
          } catch (e) {
            patchCandidate(id, (c) => ({
              ...c,
              status: "error",
              error: e instanceof Error ? e.message : "Screening failed",
            }));
          }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      setScreening(false);
    },
    [patchCandidate]
  );

  if (!hydrated) return <div className="min-h-screen" />;

  const done = state.candidates.filter((c) => c.status === "done").length;
  const tabs: { id: Tab; label: string; icon: typeof FileText; badge?: string }[] = [
    { id: "scorecard", label: "1. Scorecard", icon: ListChecks, badge: state.rubric ? String(state.rubric.criteria.length) : undefined },
    { id: "resumes", label: "2. Resumes", icon: FileText, badge: state.candidates.length ? String(state.candidates.length) : undefined },
    { id: "results", label: "3. Results", icon: Users, badge: done ? String(done) : undefined },
    { id: "publish", label: "4. Publish & distribute", icon: Megaphone },
  ];

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-700 text-white">
              <BadgeCheck size={18} />
            </span>
            <div>
              <h1 className="text-base font-semibold leading-tight">Shortlist</h1>
              <p className="text-xs text-stone-500">AI recruiter agent: evidence in, decisions out</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium",
                status?.live && !state.forceDemo ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
              )}
              title={status?.live ? "Uses the Gemini API on the server" : "No GEMINI_API_KEY set on the server"}
            >
              <Cpu size={13} />
              {status === null
                ? "Checking engine..."
                : status.live && !state.forceDemo
                  ? `Live AI: ${status.model}`
                  : "Demo engine (offline rules)"}
            </span>
            {status?.live && (
              <label className="flex cursor-pointer items-center gap-1.5 text-stone-600">
                <input
                  type="checkbox"
                  checked={state.forceDemo}
                  onChange={(e) => update((s) => ({ ...s, forceDemo: e.target.checked }))}
                />
                Force demo
              </label>
            )}
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4" aria-label="Workflow steps">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={clsx(
                "flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition",
                tab === t.id ? "border-teal-700 text-teal-800" : "border-transparent text-stone-500 hover:text-stone-800"
              )}
            >
              <t.icon size={15} />
              {t.label}
              {t.badge && <span className="rounded-full bg-stone-100 px-1.5 text-xs text-stone-600">{t.badge}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === "scorecard" && (
          <ScorecardTab state={state} update={update} setRubric={setRubric} goNext={() => setTab("resumes")} />
        )}
        {tab === "resumes" && (
          <ResumesTab
            state={state}
            update={update}
            screening={screening}
            runScreening={async () => {
              setTab("results");
              await runScreening();
            }}
            goScorecard={() => setTab("scorecard")}
          />
        )}
        {tab === "results" && (
          <ResultsTab
            state={state}
            update={update}
            patchCandidate={patchCandidate}
            screening={screening}
            rescreen={runScreening}
            goResumes={() => setTab("resumes")}
            goPublish={() => setTab("publish")}
          />
        )}
        {tab === "publish" && <PublishTab state={state} update={update} goScorecard={() => setTab("scorecard")} />}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-stone-400">
        Scores are computed in code from evidence labels. Every quote is checked against the resume text.
      </footer>
    </div>
  );
}
