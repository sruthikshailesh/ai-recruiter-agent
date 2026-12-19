import type {
  Bucket,
  Candidate,
  Criterion,
  RawEvaluation,
  Rubric,
  Status,
  VerifiedEvidence,
} from "./schemas";

/** Collapse whitespace/quotes/case so a model's quote still matches the source text. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** A quote is verified only if it literally appears in the resume text. */
export function quoteAppearsIn(quote: string, text: string): boolean {
  const q = normalize(quote);
  if (q.length < 6) return false;
  return normalize(text).includes(q);
}

const VALUE: Record<Status, number> = {
  met: 1,
  partial: 0.5,
  unclear: 0.25,
  missing: 0,
  flagged: 0,
};

/**
 * Merge the model's per-criterion labels with the rubric and the resume text.
 * Any "met"/"partial" claim whose quote can't be found in the resume is downgraded to "unclear".
 */
export function verifyEvidence(
  raw: RawEvaluation,
  rubric: Rubric,
  text: string
): VerifiedEvidence[] {
  const byId = new Map(raw.items.map((i) => [i.criterionId, i]));
  return rubric.criteria.map((c) => {
    const item = byId.get(c.id);
    if (!item) {
      return {
        criterionId: c.id,
        status: c.type === "red_flag" ? "missing" : "unclear",
        quote: "",
        note: c.type === "red_flag" ? "No red flag found." : "Not assessed.",
        label: c.label,
        type: c.type,
        weight: c.weight,
        quoteVerified: false,
      } as VerifiedEvidence;
    }
    const hasQuote = item.quote.trim().length > 0;
    const verified = hasQuote && quoteAppearsIn(item.quote, text);
    let status = item.status;
    let note = item.note;
    const claimsEvidence = status === "met" || status === "partial" || status === "flagged";
    if (claimsEvidence && !verified) {
      // Experience is often inferred from dates, so allow a numeric claim without a quote.
      if (!(c.minYears && !hasQuote)) {
        status = "unclear";
        note = `${note} (Quote could not be matched to the resume, so this was downgraded.)`;
      }
    }
    return {
      ...item,
      status,
      note,
      label: c.label,
      type: c.type,
      weight: c.weight,
      quoteVerified: verified,
    };
  });
}

export type ScoreResult = { score: number; bucket: Bucket; reason: string };

/** Deterministic scoring: the score is arithmetic over labels, not a model's opinion. */
export function scoreCandidate(evidence: VerifiedEvidence[]): ScoreResult {
  const scored = evidence.filter((e) => e.type !== "red_flag");
  const total = scored.reduce(
    (sum, e) => sum + e.weight * (e.type === "must" ? 2 : 1),
    0
  );
  const got = scored.reduce(
    (sum, e) => sum + e.weight * (e.type === "must" ? 2 : 1) * VALUE[e.status],
    0
  );
  const flags = evidence.filter((e) => e.type === "red_flag" && e.status === "flagged");
  let score = total === 0 ? 0 : Math.round((got / total) * 100);
  score = Math.max(0, score - flags.length * 10);

  const musts = evidence.filter((e) => e.type === "must");
  const missing = musts.filter((e) => e.status === "missing");
  const unclear = musts.filter((e) => e.status === "unclear");
  const partial = musts.filter((e) => e.status === "partial");
  const shaky = [...partial, ...unclear];

  let bucket: Bucket;
  let reason: string;
  if (missing.length >= 2 || score < 40) {
    bucket = "archive";
    const parts: string[] = [];
    if (missing.length) parts.push(`missing ${missing.length} must-have${missing.length > 1 ? "s" : ""}: ${missing.map((m) => m.label).join("; ")}`);
    if (partial.length >= 2) parts.push("most must-haves appear only in a skills list, with no work showing them");
    if (flags.length) parts.push(`red flag: ${flags.map((f) => f.label).join("; ")}`);
    if (!parts.length) parts.push(`overall match is low (${score})`);
    reason = parts.join(" | ");
  } else if (missing.length === 0 && unclear.length === 0 && partial.length <= 1 && score >= 70 && flags.length === 0) {
    bucket = "shortlist";
    reason = "Every must-have is covered with evidence and no red flags were found.";
  } else {
    bucket = "maybe";
    const parts: string[] = [];
    if (missing.length) parts.push(`missing: ${missing.map((m) => m.label).join("; ")}`);
    if (shaky.length) parts.push(`needs clarification: ${shaky.map((m) => m.label).join("; ")}`);
    if (flags.length) parts.push(`red flag: ${flags.map((f) => f.label).join("; ")}`);
    reason = parts.length ? parts.join(" | ") : `Decent match (${score}) but below the shortlist bar.`;
  }
  reason = reason.charAt(0).toUpperCase() + reason.slice(1);
  return { score, bucket, reason };
}

export function applyEvaluation(
  c: Candidate,
  raw: RawEvaluation,
  rubric: Rubric,
  engine: "live" | "demo"
): Candidate {
  const evidence = verifyEvidence(raw, rubric, c.text);
  const { score, bucket, reason } = scoreCandidate(evidence);
  return {
    ...c,
    status: "done",
    engine,
    name: raw.name,
    email: raw.email,
    headline: raw.headline,
    yearsExperience: raw.yearsExperience,
    summary: raw.summary,
    evidence,
    score,
    bucket,
    bucketReason: reason,
    error: undefined,
  };
}

export function effectiveBucket(c: Candidate): Bucket | undefined {
  return c.override ?? c.bucket;
}

export function describeCriterion(c: Criterion): string {
  const kind = c.type === "must" ? "Must-have" : c.type === "nice" ? "Nice-to-have" : "Red flag";
  return `${kind} (weight ${c.weight}): ${c.label}`;
}

/** Re-score locally after the recruiter edits weights/types/labels. No model call needed. */
export function rescoreCandidate(c: Candidate, rubric: Rubric): Candidate {
  if (c.status !== "done" || !c.evidence) return c;
  const byId = new Map(c.evidence.map((e) => [e.criterionId, e]));
  let stale = false;
  const evidence: VerifiedEvidence[] = rubric.criteria.map((cr) => {
    const e = byId.get(cr.id);
    if (!e) {
      stale = true;
      return {
        criterionId: cr.id,
        status: cr.type === "red_flag" ? "missing" : "unclear",
        quote: "",
        note: "Added after screening. Re-run screening to assess.",
        label: cr.label,
        type: cr.type,
        weight: cr.weight,
        quoteVerified: false,
      };
    }
    return { ...e, label: cr.label, type: cr.type, weight: cr.weight };
  });
  const r = scoreCandidate(evidence);
  return { ...c, evidence, score: r.score, bucket: r.bucket, bucketReason: r.reason, stale };
}
