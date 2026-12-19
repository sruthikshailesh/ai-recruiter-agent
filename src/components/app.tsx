"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FileSearch,
  FileText,
  LayoutGrid,
  ListChecks,
  Megaphone,
  Menu,
  Plus,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import clsx from "clsx";
import { api, EMPTY, useAppState } from "@/lib/store";
import { applyEvaluation, rescoreCandidate } from "@/lib/scoring";
import { SAMPLE_JD, SAMPLE_RESUMES, SAMPLE_RUBRIC } from "@/lib/sample";
import type { Candidate, RawEvaluation, Rubric } from "@/lib/schemas";
import { DashboardTab } from "./dashboard-tab";
import { ScorecardTab } from "./scorecard-tab";
import { ResumesTab } from "./resumes-tab";
import { ResultsTab } from "./results-tab";
import { AuditTab } from "./audit-tab";
import { PublishTab } from "./publish-tab";
import { Toggle, GlobalLoadingBar } from "./ui";

type Tab = "dashboard" | "scorecard" | "resumes" | "results" | "audit" | "publish";

function BrandMark() {
  return (
    <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-slate-800 via-slate-900 to-neutral-900 text-white shadow-[0_6px_16px_-6px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]">
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="14" height="2.2" rx="1.1" fill="white" fillOpacity="0.95" />
        <rect x="3" y="9" width="10" height="2.2" rx="1.1" fill="#5eead4" />
        <rect x="3" y="14" width="7" height="2.2" rx="1.1" fill="white" fillOpacity="0.55" />
        <circle cx="15.5" cy="14.2" r="2.2" fill="#5eead4" />
      </svg>
    </span>
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function App() {
  const [state, update, hydrated] = useAppState();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [auditCandidateId, setAuditCandidateId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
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

  const loadSampleWorkspace = useCallback(() => {
    update((s) => {
      const seen = new Set(s.candidates.map((c) => c.text.trim()));
      const fresh: Candidate[] = SAMPLE_RESUMES.filter((i) => !seen.has(i.text.trim())).map((i) => ({
        id: uid(),
        fileName: i.fileName,
        text: i.text,
        status: "pending",
      }));
      return {
        ...s,
        jd: s.jd.trim().length >= 20 ? s.jd : SAMPLE_JD,
        rubric: s.rubric ?? SAMPLE_RUBRIC,
        rubricEngine: s.rubricEngine ?? "demo",
        candidates: [...s.candidates, ...fresh],
      };
    });
  }, [update]);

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
      queue.forEach((id) =>
        patchCandidate(id, (c) => ({ ...c, status: "screening", error: undefined }))
      );

      const worker = async () => {
        for (;;) {
          const id = queue.shift();
          if (!id) return;
          const cand = stateRef.current.candidates.find((c) => c.id === id);
          if (!cand) continue;
          try {
            let out: { raw: RawEvaluation; engine: "live" | "demo" } | null = null;
            for (let attempt = 0; attempt < 4 && !out; attempt++) {
              try {
                out = await api("/api/screen", {
                  text: cand.text,
                  rubric,
                  forceDemo: stateRef.current.forceDemo,
                });
              } catch (e) {
                if (!(e instanceof Error) || e.message !== "rate_limited") throw e;
                await new Promise((r) => setTimeout(r, 7000 * (attempt + 1)));
              }
            }
            out ??= await api("/api/screen", { text: cand.text, rubric, forceDemo: true });
            const result = out!;
            patchCandidate(id, (c) => ({
              ...applyEvaluation(c, result.raw, rubric, result.engine),
              stale: false,
            }));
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

  const goTab = (next: Tab) => {
    setTab(next);
    setDrawerOpen(false);
  };

  const openAudit = (candidateId?: string) => {
    if (candidateId) setAuditCandidateId(candidateId);
    setTab("audit");
    setDrawerOpen(false);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    update(() => EMPTY);
    setAuditCandidateId(null);
    setConfirmReset(false);
    setTab("dashboard");
    setDrawerOpen(false);
  };

  if (!hydrated) {
    return (
      <div className="relative min-h-screen">
        <div className="ambient-canvas" aria-hidden="true">
          <div className="ambient-orb ambient-orb-1" />
          <div className="ambient-orb ambient-orb-2" />
          <div className="ambient-orb ambient-orb-3" />
          <div className="ambient-grid" />
          <div className="ambient-grain" />
        </div>
      </div>
    );
  }

  const done = state.candidates.filter((c) => c.status === "done");
  const isLive = Boolean(status?.live && !state.forceDemo);

  const navItems: { id: Tab; label: string; icon: typeof FileText; badge?: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
    {
      id: "scorecard",
      label: "Scorecard",
      icon: ListChecks,
      badge: state.rubric ? String(state.rubric.criteria.length) : undefined,
    },
    {
      id: "resumes",
      label: "Resumes",
      icon: FileText,
      badge: state.candidates.length ? String(state.candidates.length) : undefined,
    },
    {
      id: "results",
      label: "Results",
      icon: Users,
      badge: done.length ? String(done.length) : undefined,
    },
    { id: "audit", label: "Resume Audit", icon: FileSearch },
    { id: "publish", label: "Publish", icon: Megaphone },
  ];

  const recentDocs = state.candidates.slice(0, 3);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-5">
        {/* Brand Row */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            onClick={() => goTab("dashboard")}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <BrandMark />
            <span className="text-[16px] font-semibold tracking-[-0.025em] text-slate-900">
              Shortlist
            </span>
          </button>
          <button
            onClick={() => setDrawerOpen(false)}
            className="cursor-pointer rounded-xl p-1.5 text-slate-500 hover:bg-slate-900/[0.06] lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Solid Obsidian Primary Action Button (just like reference) */}
        <button
          onClick={() => goTab("resumes")}
          className="btn-obsidian flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-[13.5px] font-medium transition active:scale-[0.985]"
        >
          <Plus size={15} />
          <span>Add Resumes</span>
        </button>

        {/* Clean Menu List */}
        <nav className="space-y-0.5" aria-label="Dashboard navigation">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-slate-400">
            Menu
          </p>
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => goTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-150",
                  active
                    ? "glass-pill-active text-slate-950"
                    : "text-slate-600 hover:bg-white/45 hover:text-slate-900"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon
                    size={16}
                    className={active ? "text-neutral-800" : "text-slate-400"}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="rounded-full bg-slate-900/[0.06] px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Recent Docs / Candidates Quick-Jump List */}
        <div className="border-t border-slate-900/[0.06] pt-4">
          <p className="px-2.5 pb-2 text-[11px] font-medium uppercase tracking-[0.05em] text-slate-400">
            Recent resumes
          </p>
          {recentDocs.length === 0 ? (
            <button
              onClick={loadSampleWorkspace}
              className="w-full cursor-pointer rounded-xl px-2.5 py-2 text-left text-[12px] text-slate-500 transition hover:bg-white/45 hover:text-neutral-800"
            >
              No resumes yet — click to load 12 samples
            </button>
          ) : (
            <ul className="space-y-1">
              {recentDocs.map((c) => {
                const name = c.name ?? c.fileName ?? c.text.split("\n")[0].slice(0, 26);
                const sub =
                  c.score !== undefined
                    ? `Score ${c.score} · ${c.status}`
                    : "Ready to audit";
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => openAudit(c.id)}
                      className={clsx(
                        "w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left transition",
                        tab === "audit" && auditCandidateId === c.id
                          ? "bg-white/65 ring-1 ring-slate-900/[0.05]"
                          : "hover:bg-white/40"
                      )}
                    >
                      <span className="block truncate text-[12.5px] font-medium text-slate-800">
                        {name}
                      </span>
                      <span className="block truncate text-[11px] text-slate-400">{sub}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Bottom Engine Status Widget */}
      <div className="space-y-3 border-t border-slate-900/[0.06] pt-4">
        <div
          className="flex items-center justify-between gap-2 px-1"
          title={
            status?.live
              ? "Uses the Gemini API on the server"
              : "No GEMINI_API_KEY set on the server"
          }
        >
          <span className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
            <span
              className={clsx(
                "relative h-2 w-2 shrink-0 rounded-full",
                status === null
                  ? "bg-slate-400"
                  : isLive
                    ? "live-pulse bg-emerald-500 text-emerald-500"
                    : "bg-amber-500"
              )}
            />
            <span className="truncate font-mono text-[11px] text-slate-700">
              {status === null ? "connecting..." : isLive ? status.model : "offline rules"}
            </span>
          </span>
          <span
            className={clsx(
              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
              isLive
                ? "bg-emerald-500/12 text-emerald-800"
                : "bg-amber-500/12 text-amber-800"
            )}
          >
            {status === null ? "…" : isLive ? "Live" : "Demo"}
          </span>
        </div>

        {status?.live && (
          <div className="px-1">
            <Toggle
              checked={state.forceDemo}
              onChange={(checked) => update((s) => ({ ...s, forceDemo: checked }))}
              label="Offline demo mode"
              align="between"
            />
          </div>
        )}

        {(state.jd.trim().length > 0 || state.rubric || state.candidates.length > 0 || state.posting) && (
          <button
            onClick={handleReset}
            className={clsx(
              "flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11.5px] font-medium transition",
              confirmReset
                ? "border-rose-500/30 bg-rose-500/12 text-rose-800"
                : "border-slate-900/[0.06] bg-white/40 text-slate-500 hover:bg-white/75 hover:text-rose-700"
            )}
          >
            <RotateCcw size={12.5} />
            {confirmReset ? "Click again to clear session" : "Reset workspace"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen">
      <GlobalLoadingBar />
      {/* Ambient Luminous Mesh Canvas */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
        <div className="ambient-orb ambient-orb-4" />
        <div className="ambient-grid" />
        <div className="ambient-grain" />
      </div>

      {/* Desktop Sticky Frosted Left Sidebar */}
      <aside className="relative z-20 hidden w-[252px] shrink-0 p-4 pr-0 lg:block">
        <div className="glass-dock glass-scroll sticky top-4 flex h-[calc(100vh-2rem)] flex-col overflow-y-auto rounded-[26px] p-4">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Frosted Sidebar Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/25 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="glass-panel-strong relative z-10 m-3 flex w-[264px] max-w-[82vw] flex-col overflow-y-auto rounded-[26px] p-4 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace Canvas */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col p-4 sm:p-6 lg:p-7">
        {/* Compact mobile bar */}
        <div className="glass-dock mb-4 flex items-center justify-between rounded-2xl px-3.5 py-2.5 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDrawerOpen(true)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border border-white/80 bg-white/60 text-slate-700"
              aria-label="Open navigation sidebar"
            >
              <Menu size={17} />
            </button>
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
              Shortlist
            </span>
          </div>
          <span className="text-xs font-medium capitalize text-slate-500">
            {tab === "audit" ? "Resume Audit" : tab}
          </span>
        </div>

        <main className="mx-auto w-full max-w-[1140px] flex-1">
          <div key={tab} className="animate-panel-enter">
            {tab === "dashboard" && (
              <DashboardTab
                state={state}
                goScorecard={() => goTab("scorecard")}
                goResumes={() => goTab("resumes")}
                goResults={() => goTab("results")}
                goAudit={openAudit}
                goPublish={() => goTab("publish")}
                onLoadSamples={loadSampleWorkspace}
              />
            )}
            {tab === "scorecard" && (
              <ScorecardTab
                state={state}
                update={update}
                setRubric={setRubric}
                goNext={() => goTab("resumes")}
              />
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
                goScorecard={() => goTab("scorecard")}
              />
            )}
            {tab === "results" && (
              <ResultsTab
                state={state}
                update={update}
                patchCandidate={patchCandidate}
                screening={screening}
                rescreen={runScreening}
                goResumes={() => goTab("resumes")}
                goPublish={() => goTab("publish")}
                onAudit={openAudit}
              />
            )}
            {tab === "audit" && (
              <AuditTab
                state={state}
                selectedId={auditCandidateId}
                onSelectId={setAuditCandidateId}
                goResumes={() => goTab("resumes")}
                goScorecard={() => goTab("scorecard")}
              />
            )}
            {tab === "publish" && (
              <PublishTab
                state={state}
                update={update}
                goScorecard={() => goTab("scorecard")}
              />
            )}
          </div>
        </main>

        {/* Minimal Footer */}
        <footer className="mx-auto mt-8 w-full max-w-[1140px]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={13.5} className="text-neutral-800" />
              Scores are computed in code from verified evidence labels. Zero invented metrics.
            </span>
            <span>Evidence in · Decisions out</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
