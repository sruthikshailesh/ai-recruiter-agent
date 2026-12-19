import { z } from "zod";

/** ---------- Rubric (the editable scorecard) ---------- */

export const CriterionType = z.enum(["must", "nice", "red_flag"]);
export type CriterionType = z.infer<typeof CriterionType>;

export const CriterionSchema = z.object({
  id: z.string().describe("short stable id such as m1, n2, r1"),
  type: CriterionType,
  label: z.string().describe("one line a recruiter can read, e.g. 'Production Next.js/React experience'"),
  weight: z.number().int().min(1).max(5).describe("importance 1-5"),
  keywords: z.array(z.string()).describe("lowercase terms that indicate this criterion is met"),
  weakKeywords: z.array(z.string()).optional().describe("terms that only hint at it (leads to 'unclear')"),
  minYears: z.number().optional().describe("for experience criteria: required years"),
  minHits: z.number().int().optional().describe("for red flags: how many keyword hits are needed to raise the flag"),
});
export type Criterion = z.infer<typeof CriterionSchema>;

export const RubricSchema = z.object({
  roleTitle: z.string(),
  company: z.string().optional(),
  experienceLevel: z.string().describe("e.g. 'Mid-level, 3-5 years'"),
  summary: z.string().describe("one sentence describing the role"),
  criteria: z.array(CriterionSchema),
});
export type Rubric = z.infer<typeof RubricSchema>;

/** ---------- Per-candidate evaluation ---------- */

export const StatusSchema = z.enum(["met", "partial", "unclear", "missing", "flagged"]);
export type Status = z.infer<typeof StatusSchema>;

export const EvidenceSchema = z.object({
  criterionId: z.string(),
  status: StatusSchema.describe(
    "met = clearly demonstrated; partial = mentioned but only listed / thin; unclear = hints only; missing = no evidence; flagged = red flag present (red_flag criteria only)"
  ),
  quote: z
    .string()
    .describe("EXACT text copied from the resume that supports the status; empty string if missing"),
  note: z.string().describe("one short sentence explaining the call"),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

/** What the model (or demo engine) returns for one resume. */
export const RawEvaluationSchema = z.object({
  name: z.string(),
  email: z.string().optional(),
  headline: z.string().describe("current/most recent role in a few words"),
  yearsExperience: z.number().describe("total years of professional experience, 0 if unknown"),
  summary: z.string().describe("2 sentences: why this candidate is or is not a fit"),
  items: z.array(EvidenceSchema),
});
export type RawEvaluation = z.infer<typeof RawEvaluationSchema>;

export type Bucket = "shortlist" | "maybe" | "archive";

export type VerifiedEvidence = Evidence & {
  label: string;
  type: CriterionType;
  weight: number;
  quoteVerified: boolean;
};

export type Candidate = {
  id: string;
  fileName?: string;
  text: string;
  status: "pending" | "screening" | "done" | "error";
  error?: string;
  engine?: "live" | "demo";
  name?: string;
  email?: string;
  headline?: string;
  yearsExperience?: number;
  summary?: string;
  evidence?: VerifiedEvidence[];
  score?: number;
  bucket?: Bucket;
  /** Why the bucket was chosen, in plain language. */
  bucketReason?: string;
  /** Recruiter's manual override. */
  override?: Bucket;
  /** True when the scorecard gained criteria after this resume was screened. */
  stale?: boolean;
};

/** ---------- Publish & distribute ---------- */

export const PostingSchema = z.object({
  title: z.string(),
  intro: z.string(),
  responsibilities: z.array(z.string()),
  requirements: z.array(z.string()),
  niceToHave: z.array(z.string()),
  benefits: z.array(z.string()),
  closing: z.string(),
  biasFlags: z.array(
    z.object({
      original: z.string().describe("risky phrase found in the ORIGINAL job description"),
      issue: z.string(),
      replacement: z.string(),
    })
  ),
  platforms: z.array(
    z.object({
      name: z.string(),
      fit: z.number().int().min(1).max(5),
      why: z.string(),
      angle: z.string().describe("how to position the posting on this platform"),
    })
  ),
});
export type Posting = z.infer<typeof PostingSchema>;

export const EmailSchema = z.object({ subject: z.string(), body: z.string() });
export type Email = z.infer<typeof EmailSchema>;
