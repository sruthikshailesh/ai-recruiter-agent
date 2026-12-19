"use client";
import { useRef, useState } from "react";
import { FilePlus2, FlaskConical, Play, Trash2, Upload } from "lucide-react";
import type { AppState } from "@/lib/store";
import { SAMPLE_RESUMES } from "@/lib/sample";
import type { Candidate } from "@/lib/schemas";
import { Button, Card, Spinner, inputCls } from "./ui";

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

  const pending = state.candidates.filter((c) => c.status !== "done").length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <Card className="p-4">
          <h2 className="mb-3 text-lg font-semibold">Add resumes</h2>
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
            className={`grid place-items-center rounded-xl border-2 border-dashed p-8 text-center text-sm transition ${
              drag ? "border-teal-600 bg-teal-50" : "border-stone-300 bg-stone-50"
            }`}
          >
            <Upload className="mb-2 text-stone-400" />
            <p className="text-stone-600">Drop PDF, DOCX or TXT files here</p>
            <Button variant="outline" className="mt-3" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? <Spinner /> : <FilePlus2 size={16} />} Choose files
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
            <ul className="mt-2 space-y-1 text-sm text-red-700" role="alert">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}

          <div className="mt-4">
            <textarea
              className={`${inputCls} h-32 resize-y font-mono text-[13px]`}
              placeholder="...or paste one resume as plain text"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              aria-label="Paste resume text"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={paste.trim().length < 20}
                onClick={() => {
                  add([{ text: paste.trim() }]);
                  setPaste("");
                }}
              >
                Add pasted resume
              </Button>
              <Button variant="ghost" onClick={() => add(SAMPLE_RESUMES)}>
                <FlaskConical size={16} /> Load 12 sample resumes
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card className="h-fit p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Batch ({state.candidates.length})</h2>
          {state.candidates.length > 0 && (
            <Button variant="danger" onClick={() => update((s) => ({ ...s, candidates: [] }))}>
              Clear all
            </Button>
          )}
        </div>
        {state.candidates.length === 0 ? (
          <p className="text-sm text-stone-500">No resumes yet. Add files, paste text, or load the sample set.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-stone-100 overflow-y-auto text-sm">
            {state.candidates.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.name ?? c.fileName ?? c.text.split("\n")[0].slice(0, 40)}</span>
                  <span className="text-xs text-stone-500">
                    {c.status === "done" ? "Screened" : c.status === "error" ? "Failed" : c.status === "screening" ? "Screening..." : "Waiting"}
                  </span>
                </span>
                <button
                  className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-700"
                  aria-label={`Remove ${c.name ?? c.fileName ?? "resume"}`}
                  onClick={() => update((s) => ({ ...s, candidates: s.candidates.filter((x) => x.id !== c.id) }))}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 border-t border-stone-100 pt-4">
          {!state.rubric ? (
            <p className="text-sm text-amber-700">
              Build and review a scorecard first.{" "}
              <button className="underline" onClick={goScorecard}>
                Go to scorecard
              </button>
            </p>
          ) : (
            <Button className="w-full" disabled={screening || pending === 0} onClick={runScreening}>
              {screening ? <Spinner /> : <Play size={16} />}
              {pending === 0 && state.candidates.length > 0
                ? "All resumes screened"
                : `Screen ${pending} resume${pending === 1 ? "" : "s"}`}
            </Button>
          )}
          <p className="mt-2 text-xs text-stone-500">
            Resumes are screened four at a time. They are sent to the server only for parsing and the AI call, and saved
            in this browser, not in a database.
          </p>
        </div>
      </Card>
    </div>
  );
}
