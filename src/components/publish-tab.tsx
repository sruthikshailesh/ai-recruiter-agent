"use client";
import { useState } from "react";
import { ArrowRight, Megaphone, ShieldAlert, Star } from "lucide-react";
import { api, type AppState } from "@/lib/store";
import type { Posting } from "@/lib/schemas";
import { Button, Card, Chip, Spinner, copyText } from "./ui";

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
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Megaphone className="mx-auto mb-2 text-stone-400" />
        <p className="text-stone-600">Paste a job description and build the scorecard first. The posting is generated from both.</p>
        <Button className="mt-3" onClick={goScorecard}>
          Go to scorecard
        </Button>
      </Card>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Publish &amp; distribute</h2>
          <p className="text-sm text-stone-500">
            A clean, bias-checked posting for {state.rubric.roleTitle}, plus where to post it and how.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {posting && state.postingEngine && (
            <Chip tone={state.postingEngine === "live" ? "green" : "amber"}>
              {state.postingEngine === "live" ? "Written by AI" : "Demo engine"}
            </Chip>
          )}
          <Button onClick={generate} disabled={loading}>
            {loading ? <Spinner /> : <Megaphone size={16} />} {posting ? "Regenerate" : "Generate posting"}
          </Button>
        </div>
      </div>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {notice && <p className="text-sm text-amber-700">{notice}</p>}

      {!posting ? (
        <Card className="grid min-h-48 place-items-center p-8 text-center text-sm text-stone-500">
          Generate the posting to see the bias check and platform recommendations.
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Ready-to-publish posting</h3>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => copy("plain", toPlainText(posting))}>
                  {copied === "plain" ? "Copied" : "Copy for LinkedIn"}
                </Button>
                <Button variant="outline" onClick={() => copy("md", toMarkdown(posting))}>
                  {copied === "md" ? "Copied" : "Copy Markdown"}
                </Button>
              </div>
            </div>
            <article className="space-y-4 text-sm leading-relaxed text-stone-800">
              <h4 className="text-xl font-semibold">{posting.title}</h4>
              <p>{posting.intro}</p>
              <PostingList title="What you'll do" items={posting.responsibilities} />
              <PostingList title="What we're looking for" items={posting.requirements} />
              <PostingList title="Nice to have" items={posting.niceToHave} />
              <PostingList title="What we offer" items={posting.benefits} />
              <p className="text-stone-600">{posting.closing}</p>
            </article>
          </Card>

          <div className="space-y-5">
            <Card className="p-4">
              <h3 className="mb-1 flex items-center gap-2 font-semibold">
                <ShieldAlert size={16} className={posting.biasFlags.length ? "text-amber-600" : "text-emerald-600"} />
                Bias check
              </h3>
              {posting.biasFlags.length === 0 ? (
                <p className="text-sm text-stone-600">No exclusionary wording found in the original description.</p>
              ) : (
                <>
                  <p className="mb-3 text-sm text-stone-500">
                    {posting.biasFlags.length} issue{posting.biasFlags.length > 1 ? "s" : ""} in your original JD, already
                    fixed in the posting.
                  </p>
                  <ul className="space-y-3">
                    {posting.biasFlags.map((f, i) => (
                      <li key={i} className="rounded-lg bg-stone-50 p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-800 line-through">{f.original}</span>
                          <ArrowRight size={13} className="text-stone-400" />
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">{f.replacement}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-stone-600">{f.issue}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>

            <Card className="p-4">
              <h3 className="mb-3 font-semibold">Where to post it</h3>
              <ul className="space-y-3">
                {posting.platforms.map((p) => (
                  <li key={p.name} className="rounded-lg border border-stone-200 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{p.name}</span>
                      <span className="flex" aria-label={`Fit ${p.fit} of 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} size={14} className={n <= p.fit ? "fill-amber-400 text-amber-400" : "text-stone-300"} />
                        ))}
                      </span>
                    </div>
                    <p className="mt-1 text-stone-600">{p.why}</p>
                    <p className="mt-1.5 text-xs text-teal-800">
                      <span className="font-semibold">Angle:</span> {p.angle}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-stone-400">
                Posting is manual: copy the text above into each platform. Nothing is published for you.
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
      <h5 className="mb-1 font-semibold">{title}</h5>
      <ul className="list-disc space-y-0.5 pl-5">
        {items.map((i, k) => (
          <li key={k}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
