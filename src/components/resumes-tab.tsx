"use client";
import { useRef, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  FilePlus2,
  FlaskConical,
  Play,
  Trash2,
  Upload,
} from "lucide-react";
import clsx from "clsx";
import type { AppState } from "@/lib/store";
import { SAMPLE_RESUMES } from "@/lib/sample";
import type { Candidate } from "@/lib/schemas";
import { Button, Card, Spinner, StatWidget, inputCls } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  screening: boolean;
  runScreening: () => void;
  goScorecard: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

export function ResumesTab({ state, update, screening, runScreening, goScorecard }: Props) {
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = (items: { fileName?: string; text: string }[]) =>
    update((s) => {
      const seen = new Set(s.candidates.map((c) => c.text.trim()));
      const fresh: Candidate[] = items
        .filter((i) => !seen.has(i.text.trim()))
        .map((i) => ({ id: uid(), fileName: i.fileName, text: i.text, status: "pending" }));
      return { ...s, candidates: [...s.candidates, ...fresh] };
    });

  async function handleFiles(files: FileList | File[]) {
    setBusy(true);
    setErrors([]);
    const errs: string[] = [];
    const ok: { fileName: string; text: string }[] = [];
    await Promise.all(
      Array.from(files).map(async (file) => {
        try {
          const fd = new FormData();
          fd.append("file", file);
          const res = await fetch("/api/parse", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Could not read file");
          ok.push({ fileName: data.fileName, text: data.text });
        } catch (e) {
          errs.push(`${file.name}: ${e instanceof Error ? e.message : "failed"}`);
        }
      })
    );
    add(ok);
    setErrors(errs);
    setBusy(false);
  }

  const total = state.candidates.length;
  const done = state.candidates.filter((c) => c.status === "done").length;
  const failed = state.candidates.filter((c) => c.status === "error").length;
  const pending = state.candidates.filter((c) => c.status !== "done").length;

  return (
    <div className="space-y-5">
      {/* Compact Frosted Batch KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatWidget label="Batch" value={total} hint="resumes loaded" accent="slate" />
        <StatWidget label="Screened" value={done} hint={total ? `${Math.round((done / total) * 100)}% done` : "0% done"} accent="teal" />
        <StatWidget label="Queued" value={pending - failed} hint="waiting" accent="amber" />
        <StatWidget label="Failed" value={failed} hint={failed ? "retry in results" : "all clear"} accent={failed ? "rose" : "slate"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Upload & Paste Glass Slab */}
        <Card tone="strong" className="p-5 sm:p-6">
          <div className="mb-4">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-teal-700">
              Candidate intake
            </p>
            <h2 className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] text-slate-900">
              Add resumes
            </h2>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
            }}
            className={clsx(
              "relative grid place-items-center rounded-[20px] border-2 border-dashed p-9 text-center transition-all duration-200",
              drag
                ? "scale-[1.005] border-teal-500/70 bg-teal-500/[0.08] shadow-[0_0_0_4px_rgba(13,148,136,0.12)]"
                : "border-slate-900/[0.12] bg-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] hover:border-slate-900/[0.2] hover:bg-white/55"
            )}
          >
            <div
              className={clsx(
                "mb-3 grid h-12 w-12 place-items-center rounded-2xl border transition-colors",
                drag
                  ? "border-teal-500/30 bg-teal-500/15 text-teal-700"
                  : "border-white/90 bg-white/75 text-slate-500 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.12)]"
              )}
            >
              <Upload size={20} />
            </div>
            <p className="text-[14px] font-medium text-slate-800">
              Drop PDF, DOCX, or TXT files here
            </p>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Duplicates are skipped automatically
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              {busy ? <Spinner /> : <FilePlus2 size={15} />}
              Choose files
            </Button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {errors.length > 0 && (
            <ul
              className="mt-3 space-y-1.5 rounded-xl border border-rose-500/20 bg-rose-500/[0.08] px-3.5 py-2.5 text-[12.5px] text-rose-800"
              role="alert"
            >
              {errors.map((e) => (
                <li key={e} className="flex items-start gap-2">
                  <CircleAlert size={14} className="mt-0.5 shrink-0" />
                  <span>{e}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5">
            <label className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-500">
              Or paste plain text
            </label>
            <textarea
              className={`${inputCls} glass-scroll h-32 resize-y font-mono text-[12.5px] leading-relaxed`}
              placeholder="Paste one resume as plain text..."
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              aria-label="Paste resume text"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={paste.trim().length < 20}
                onClick={() => {
                  add([{ text: paste.trim() }]);
                  setPaste("");
                }}
              >
                Add pasted resume
              </Button>
              <Button variant="ghost" size="sm" onClick={() => add(SAMPLE_RESUMES)}>
                <FlaskConical size={14} />
                Load 12 sample resumes
              </Button>
            </div>
          </div>
        </Card>

        {/* Queue Glass Panel */}
        <Card className="flex h-fit flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-slate-500">
                Queue
              </p>
              <h2 className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] text-slate-900">
                Batch <span className="font-normal tabular-nums text-slate-400">({total})</span>
              </h2>
            </div>
            {total > 0 && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => update((s) => ({ ...s, candidates: [] }))}
              >
                Clear all
              </Button>
            )}
          </div>

          {total === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-900/10 bg-white/30 px-4 py-8 text-center">
              <p className="text-[13.5px] font-medium text-slate-600">Queue is empty</p>
              <p className="mt-1 text-[12px] text-slate-500">
                Drop files, paste a resume, or load the sample set to start screening.
              </p>
            </div>
          ) : (
            <ul className="glass-scroll max-h-[22rem] space-y-2 overflow-y-auto pr-1 text-sm">
              {state.candidates.map((c) => {
                const label = c.name ?? c.fileName ?? c.text.split("\n")[0].slice(0, 40);
                return (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/75 bg-white/50 px-3.5 py-2.5 ring-1 ring-slate-900/[0.04] transition hover:bg-white/70"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {c.status === "done" ? (
                        <CheckCircle2 size={15} className="shrink-0 text-teal-600" />
                      ) : c.status === "error" ? (
                        <CircleAlert size={15} className="shrink-0 text-rose-500" />
                      ) : c.status === "screening" ? (
                        <Spinner className="shrink-0 text-teal-600" />
                      ) : (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-slate-900">
                          {label}
                        </span>
                        <span className="block font-mono text-[10.5px] uppercase tracking-[0.04em] text-slate-500">
                          {c.status === "done"
                            ? "Screened"
                            : c.status === "error"
                              ? "Failed"
                              : c.status === "screening"
                                ? "Screening..."
                                : "Waiting"}
                        </span>
                      </span>
                    </div>
                    <button
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-700"
                      aria-label={`Remove ${c.name ?? c.fileName ?? "resume"}`}
                      onClick={() =>
                        update((s) => ({ ...s, candidates: s.candidates.filter((x) => x.id !== c.id) }))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-5 border-t border-slate-900/[0.06] pt-4">
            {!state.rubric ? (
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.09] px-3.5 py-3 text-[13px] text-amber-900">
                Build and review a scorecard first.{" "}
                <button
                  className="cursor-pointer font-semibold underline decoration-amber-600/50 underline-offset-2 hover:text-amber-950"
                  onClick={goScorecard}
                >
                  Open scorecard
                </button>
              </div>
            ) : (
              <Button
                variant="accent"
                className="w-full"
                disabled={screening || pending === 0}
                onClick={runScreening}
              >
                {screening ? <Spinner /> : <Play size={15} />}
                {pending === 0 && total > 0
                  ? "All resumes screened"
                  : `Screen ${pending} resume${pending === 1 ? "" : "s"}`}
              </Button>
            )}
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-slate-500">
              Processed 4 at a time. Resumes stay in your browser storage — never persisted to a
              database.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
