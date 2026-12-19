"use client";
import { useState } from "react";
import { ArrowRight, Check, Copy, Megaphone, ShieldAlert, ShieldCheck } from "lucide-react";
import clsx from "clsx";
import { api, type AppState } from "@/lib/store";
import type { Posting } from "@/lib/schemas";
import { Button, Card, Chip, LoadingBar, Spinner, copyText } from "./ui";

type Props = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  goScorecard: () => void;
};

function toPlainText(p: Posting): string {
  const list = (items: string[]) => items.map((i) => `• ${i}`).join("\n");
  return [
    p.title,
    "",
    p.intro,
    "",
    "What you'll do",
    list(p.responsibilities),
    "",
    "What we're looking for",
    list(p.requirements),
    p.niceToHave.length ? `\nNice to have\n${list(p.niceToHave)}` : "",
    p.benefits.length ? `\nWhat we offer\n${list(p.benefits)}` : "",
    "",
    p.closing,
  ]
    .filter((x) => x !== undefined)
    .join("\n")
    .trim();
}

function toMarkdown(p: Posting): string {
  const list = (items: string[]) => items.map((i) => `- ${i}`).join("\n");
  return `# ${p.title}\n\n${p.intro}\n\n## What you'll do\n${list(p.responsibilities)}\n\n## What we're looking for\n${list(p.requirements)}\n\n${
    p.niceToHave.length ? `## Nice to have\n${list(p.niceToHave)}\n\n` : ""
  }${p.benefits.length ? `## What we offer\n${list(p.benefits)}\n\n` : ""}${p.closing}\n`;
}

export function PublishTab({ state, update, goScorecard }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const posting = state.posting;

  async function generate() {
    if (!state.rubric) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const out = await api<{ posting: Posting; engine: "live" | "demo"; warning?: string }>("/api/publish", {
        jd: state.jd,
        rubric: state.rubric,
        forceDemo: state.forceDemo,
      });
      update((s) => ({ ...s, posting: out.posting, postingEngine: out.engine }));
      setNotice(out.warning ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the posting.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(label: string, text: string) {
    if (await copyText(text)) {
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    }
  }

  if (!state.rubric || state.jd.trim().length < 20)
    return (
      <Card tone="strong" className="mx-auto max-w-lg p-10 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-white/90 bg-white/70 text-slate-500 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.14)]">
          <Megaphone size={20} />
        </div>
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
          Build your scorecard first
        </h2>
        <p className="mt-1.5 text-[13.5px] text-slate-600">
          Paste a job description and draft the scorecard. The bias-checked posting is created from
          both.
        </p>
        <Button className="mt-5" onClick={goScorecard}>
          Go to scorecard
          <ArrowRight size={15} />
        </Button>
      </Card>
    );

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <Card tone="strong" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-medium text-neutral-800">
            Distribution
          </p>
          <h2 className="mt-0.5 text-[20px] font-semibold tracking-[-0.025em] text-slate-900">
            Publish &amp; distribute
          </h2>
          <p className="mt-0.5 text-[13px] text-slate-500">
            A bias-checked posting for {state.rubric.roleTitle}, plus tailored channel picks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {posting && state.postingEngine && (
            <Chip tone={state.postingEngine === "live" ? "green" : "amber"}>
              <span
                className={clsx(
                  "h-1.5 w-1.5 rounded-full",
                  state.postingEngine === "live" ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
              {state.postingEngine === "live" ? "Live draft" : "Offline rules"}
            </Chip>
          )}
          <Button onClick={generate} disabled={loading}>
            {loading ? <Spinner /> : <Megaphone size={15} />}
            {posting ? "Regenerate posting" : "Generate posting"}
          </Button>
        </div>
      </Card>

      {loading && (
        <Card className="p-4">
          <LoadingBar label="Writing the posting, running the bias check and ranking platforms" />
        </Card>
      )}

      {error && (
        <div
          className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.08] px-4 py-2.5 text-[13px] text-rose-800 backdrop-blur-md"
          role="alert"
        >
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.1] px-4 py-2.5 text-[13px] text-amber-900 backdrop-blur-md">
          {notice}
        </div>
      )}

      {!posting ? (
        <Card className="grid min-h-56 place-items-center p-10 text-center">
          <div className="max-w-sm">
            <p className="text-[15px] font-semibold text-slate-800">Ready to draft the posting</p>
            <p className="mt-1.5 text-[13px] text-slate-500">
              Generate to run the exclusionary-language check and get ranked distribution channels.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {/* Editorial Posting Document */}
          <Card tone="strong" className="p-6 sm:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-900/[0.06] pb-4">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Formatted draft
                </p>
                <h3 className="text-[15px] font-semibold text-slate-900">Ready-to-publish posting</h3>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => copy("plain", toPlainText(posting))}>
                  {copied === "plain" ? <Check size={13.5} /> : <Copy size={13.5} />}
                  {copied === "plain" ? "Copied" : "LinkedIn text"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => copy("md", toMarkdown(posting))}>
                  {copied === "md" ? <Check size={13.5} /> : <Copy size={13.5} />}
                  {copied === "md" ? "Copied" : "Markdown"}
                </Button>
              </div>
            </div>

            <article className="space-y-5 text-[14px] leading-[1.68] text-slate-700">
              <h4 className="text-[22px] font-semibold tracking-[-0.03em] text-slate-950">
                {posting.title}
              </h4>
              <p className="text-slate-700">{posting.intro}</p>
              <PostingList title="What you'll do" items={posting.responsibilities} />
              <PostingList title="What we're looking for" items={posting.requirements} />
              <PostingList title="Nice to have" items={posting.niceToHave} />
              <PostingList title="What we offer" items={posting.benefits} />
              <p className="border-t border-slate-900/[0.06] pt-4 text-[13.5px] text-slate-600">
                {posting.closing}
              </p>
            </article>
          </Card>

          {/* Right Rail: Bias Check + Platforms */}
          <div className="space-y-5">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                  {posting.biasFlags.length ? (
                    <ShieldAlert size={16} className="text-amber-600" />
                  ) : (
                    <ShieldCheck size={16} className="text-neutral-800" />
                  )}
                  Bias check
                </h3>
                <Chip tone={posting.biasFlags.length ? "amber" : "green"}>
                  {posting.biasFlags.length ? `${posting.biasFlags.length} fixed` : "Clean"}
                </Chip>
              </div>

              {posting.biasFlags.length === 0 ? (
                <p className="text-[13px] text-slate-600">
                  No exclusionary wording found in the original description.
                </p>
              ) : (
                <>
                  <p className="mb-3 text-[12.5px] text-slate-500">
                    Issues spotted in the original JD and already rewritten in the draft.
                  </p>
                  <ul className="space-y-2.5">
                    {posting.biasFlags.map((f, i) => (
                      <li
                        key={i}
                        className="rounded-2xl border border-white/75 bg-white/50 p-3.5 text-[13px] ring-1 ring-slate-900/[0.04]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[12px] text-rose-800 line-through">
                            {f.original}
                          </span>
                          <ArrowRight size={12.5} className="text-slate-400" />
                          <span className="rounded-md bg-emerald-500/12 px-2 py-0.5 text-[12px] font-medium text-emerald-900">
                            {f.replacement}
                          </span>
                        </div>
                        <p className="mt-2 text-[12px] leading-relaxed text-slate-600">{f.issue}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                Where to post it
              </h3>
              <ul className="space-y-2.5">
                {posting.platforms.map((p) => (
                  <li
                    key={p.name}
                    className="rounded-2xl border border-white/75 bg-white/50 p-3.5 text-[13px] ring-1 ring-slate-900/[0.04] transition hover:bg-white/65"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-slate-900">{p.name}</span>
                      <div className="flex items-center gap-1" aria-label={`Fit ${p.fit} of 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span
                            key={n}
                            className={clsx(
                              "h-2 w-3.5 rounded-full transition-colors",
                              n <= p.fit ? "bg-neutral-900" : "bg-slate-900/[0.09]"
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">{p.why}</p>
                    <p className="mt-2 rounded-lg bg-neutral-900/[0.07] px-2.5 py-1.5 text-[12px] text-neutral-800">
                      <span className="font-semibold text-neutral-800">
                        Angle:{" "}
                      </span>
                      {p.angle}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11.5px] text-slate-500">
                Posting is manual — copy the draft into each platform. Nothing is published for you.
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function PostingList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h5 className="mb-1.5 text-[13.5px] font-semibold tracking-[-0.01em] text-slate-900">
        {title}
      </h5>
      <ul className="space-y-1 pl-4 text-slate-700 marker:text-neutral-800 list-disc">
        {items.map((i, k) => (
          <li key={k}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
