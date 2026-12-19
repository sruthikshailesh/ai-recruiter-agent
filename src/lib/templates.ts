import type { Candidate, Email, Rubric } from "./schemas";
import { effectiveBucket } from "./scoring";

export type EmailKind = "invite" | "clarify" | "reject";

function first(name?: string) {
  return (name ?? "there").split(/\s+/)[0];
}

function strengths(c: Candidate, n = 2): string[] {
  return (c.evidence ?? [])
    .filter((e) => e.type !== "red_flag" && e.status === "met" && e.quote)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map((e) => e.label);
}

function gaps(c: Candidate) {
  return (c.evidence ?? []).filter(
    (e) => e.type === "must" && (e.status === "partial" || e.status === "unclear" || e.status === "missing")
  );
}

export function emailTemplate(kind: EmailKind, c: Candidate, rubric: Rubric, sender = "The hiring team"): Email {
  const role = rubric.roleTitle;
  const company = rubric.company ?? "our team";
  const s = strengths(c);

  if (kind === "invite") {
    return {
      subject: `Interview invitation: ${role}${rubric.company ? " at " + rubric.company : ""}`,
      body: `Hi ${first(c.name)},

Thank you for applying for the ${role} role. Your background stood out${s.length ? ", especially your experience with " + s.join(" and ").toLowerCase() : ""}.

We'd like to invite you to a 45-minute conversation about the role and your work. Could you share two or three time slots that suit you in the next week?

Looking forward to speaking with you.

Best regards,
${sender}`,
    };
  }

  if (kind === "clarify") {
    const g = gaps(c);
    const asks = g.length
      ? g.map((x, i) => `${i + 1}. ${x.status === "missing" ? "Do you have experience with" : "Could you tell us more about your experience with"} ${x.label.toLowerCase()}? A link or a short example of something you built is perfect.`).join("\n")
      : "1. Could you share a short example of a recent project you built end-to-end?";
    return {
      subject: `A quick question about your application for ${role}`,
      body: `Hi ${first(c.name)},

Thanks for applying to ${company}. Your resume is interesting and we'd like to understand a few things better before deciding next steps:

${asks}

A few lines in reply is plenty.

Best regards,
${sender}`,
    };
  }

  return {
    subject: `Your application for ${role}`,
    body: `Hi ${first(c.name)},

Thank you for the time you put into applying for the ${role} role at ${company}. After careful review, we won't be moving forward with your application for this position, as we're prioritising profiles that more closely match the specific requirements of this role.

This is not a judgement of your overall ability, and we'd welcome an application for future openings that fit your experience.

Best wishes,
${sender}`,
  };
}

export function briefTemplate(top: Candidate[], rubric: Rubric): string {
  if (top.length === 0) return "No candidates are in the shortlist yet.";
  const parts = top.map((c, i) => {
    const s = strengths(c, 3);
    const g = gaps(c);
    return `${i + 1}. ${c.name} (${c.score}/100): strongest on ${s.length ? s.join(", ").toLowerCase() : "general fit"}${g.length ? `; still to confirm: ${g.map((x) => x.label.toLowerCase()).join(", ")}` : "; no must-have gaps found"}.`;
  });
  const pool = top.length;
  const intro = pool === 1 ? "this candidate ranks highest" : `these ${pool} candidates rank highest`;
  return `For the ${rubric.roleTitle} search, ${intro} against the agreed scorecard, with each claim backed by a quote from the resume. ${parts.join(" ")}${pool > 1 ? " We recommend interviewing in this order." : ""}`;
}

export function bucketLabel(c: Candidate): string {
  const b = effectiveBucket(c);
  return b === "shortlist" ? "Shortlist" : b === "maybe" ? "Maybe" : "Archive";
}
