/**
 * Offline "demo engine".
 * Used when no GEMINI_API_KEY is set (or the live call fails), so the repo always runs.
 * It follows the same contract as the LLM: a label + an exact quote per criterion.
 * It is deliberately simple (keyword evidence) but reacts to rubric edits, and every quote
 * is a real line from the resume, so the verification step works the same way.
 */
import type { Criterion, Posting, RawEvaluation, Rubric, Evidence } from "./schemas";
import { SAMPLE_RUBRIC } from "./sample";

const SKILL_DICTIONARY = [
  "typescript", "javascript", "react", "next.js", "vue", "angular", "node.js", "node", "python",
  "java", "go", "rust", "c#", "c++", "sql", "postgres", "mongodb", "fastapi", "django", "express",
  "llm", "openai", "gemini", "claude", "rag", "langchain", "prompt", "embeddings", "machine learning",
  "n8n", "zapier", "make.com", "docker", "kubernetes", "aws", "gcp", "azure", "vercel",
  "github actions", "ci/cd", "terraform", "figma", "tailwind", "graphql", "rest", "seo", "crm",
  "hubspot", "salesforce", "tableau", "excel", "unity", "flutter", "swift", "kotlin",
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function kwRegex(kw: string) {
  return new RegExp(`(?<![a-z0-9])${escapeRe(kw.toLowerCase())}(?![a-z0-9])`, "i");
}

/** ---------- Rubric extraction ---------- */

export function extractRubricDemo(jd: string): Rubric {
  if (/lumen growth studio/i.test(jd) && /rockstar/i.test(jd)) return SAMPLE_RUBRIC;

  const lines = jd.split("\n").map((l) => l.trim());
  const roleTitle = (lines.find((l) => l.length > 0) ?? "Open role").replace(/\s*\(.*\)\s*$/, "");
  let section: "none" | "must" | "nice" = "none";
  const criteria: Criterion[] = [];
  let m = 0;
  let n = 0;

  for (const line of lines) {
    if (/^(what we('| a)?re looking for|requirements?|qualifications?|must[- ]haves?|you have|who you are)/i.test(line)) {
      section = "must";
      continue;
    }
    if (/^(nice to have|bonus|preferred|plus|good to have)/i.test(line)) {
      section = "nice";
      continue;
    }
    if (/^(what you'?ll do|responsibilities|about|benefits|perks|we offer)/i.test(line)) {
      section = "none";
      continue;
    }
    if (section === "none" || !/^[-*•]/.test(line)) continue;
    const text = line.replace(/^[-*•]\s*/, "");
    const years = /(\d+)\+?\s*(?:years|yrs)/i.exec(text);
    const found = SKILL_DICTIONARY.filter((s) => kwRegex(s).test(text));
    const fallback = text
      .toLowerCase()
      .split(/[^a-z0-9.+#]+/)
      .filter((w) => w.length > 5)
      .slice(0, 3);
    const keywords = found.length ? found : fallback;
    const isMust = section === "must";
    criteria.push({
      id: isMust ? `m${++m}` : `n${++n}`,
      type: isMust ? "must" : "nice",
      label: text.length > 90 ? text.slice(0, 87) + "..." : text,
      weight: isMust ? 4 : 2,
      keywords: years ? [] : keywords,
      minYears: years ? Number(years[1]) : undefined,
    });
  }

  if (criteria.length === 0) {
    const found = SKILL_DICTIONARY.filter((s) => kwRegex(s).test(jd)).slice(0, 5);
    found.forEach((k, i) =>
      criteria.push({ id: `m${i + 1}`, type: "must", label: `Experience with ${k}`, weight: 4, keywords: [k] })
    );
  }

  criteria.push({
    id: "r1",
    type: "red_flag",
    label: "Repeated very short stints (under 7 months)",
    weight: 3,
    keywords: ["3 months", "4 months", "5 months", "6 months"],
    minHits: 2,
  });

  const yearsAll = /(\d+)\+?\s*(?:years|yrs)/i.exec(jd);
  return {
    roleTitle,
    experienceLevel: yearsAll ? `${yearsAll[1]}+ years` : "Not specified",
    summary: `Hiring for ${roleTitle}.`,
    criteria,
  };
}

/** ---------- Resume evaluation ---------- */

const BULLET = /^\s*[-*•]\s*/;

function cleanLine(line: string): string {
  return line.replace(BULLET, "").trim().slice(0, 240);
}

function isListLine(line: string): boolean {
  return /^\s*(skills?|tech(nical)? stack|technologies|tools)\b/i.test(line) || (line.match(/,/g)?.length ?? 0) >= 5;
}

function findYears(text: string): { years: number; line: string } {
  let best = { years: 0, line: "" };
  for (const line of text.split("\n")) {
    const re = /(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)/gi;
    let match: RegExpExecArray | null;
    while ((match = re.exec(line))) {
      const y = Number(match[1]);
      if (y > best.years && y < 50) best = { years: y, line: cleanLine(line) };
    }
  }
  return best;
}

export function evaluateDemo(text: string, rubric: Rubric): RawEvaluation {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const name = (lines[0] ?? "Unknown candidate").trim().slice(0, 60);
  const headline = (lines[1] ?? "").split("|")[0].trim().slice(0, 80);
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.exec(text)?.[0];
  const { years, line: yearsLine } = findYears(text);

  const items: Evidence[] = rubric.criteria.map((c) => {
    if (c.minYears !== undefined) {
      if (years === 0)
        return { criterionId: c.id, status: "unclear", quote: "", note: "No total years of experience stated." };
      const status = years >= c.minYears ? "met" : years >= c.minYears - 1 ? "partial" : "missing";
      return {
        criterionId: c.id,
        status,
        quote: yearsLine,
        note: `${years} years stated vs ${c.minYears}+ required.`,
      };
    }

    const strong = c.keywords.map(kwRegex);
    const weak = (c.weakKeywords ?? []).map(kwRegex);

    if (c.type === "red_flag") {
      const hitLines = lines.filter((l) => strong.some((re) => re.test(l)));
      const hits = strong.reduce((n, re) => n + (text.match(new RegExp(re.source, "gi"))?.length ?? 0), 0);
      const needed = c.minHits ?? 1;
      if (hits >= needed && hitLines.length)
        return {
          criterionId: c.id,
          status: "flagged",
          quote: cleanLine(hitLines[0]),
          note: `${hits} matching signals found.`,
        };
      return { criterionId: c.id, status: "missing", quote: "", note: "No red flag found." };
    }

    const strongLines = lines.filter((l) => strong.some((re) => re.test(l)));
    const body = strongLines.filter((l) => !isListLine(l));
    if (body.length) {
      const best = body.sort((a, b) => b.length - a.length)[0];
      return {
        criterionId: c.id,
        status: "met",
        quote: cleanLine(best),
        note: "Demonstrated in the work history.",
      };
    }
    if (strongLines.length)
      return {
        criterionId: c.id,
        status: "partial",
        quote: cleanLine(strongLines[0]),
        note: "Only appears in a skills list, with no project or role showing it in use.",
      };
    const weakLines = lines.filter((l) => weak.some((re) => re.test(l)));
    if (weakLines.length)
      return {
        criterionId: c.id,
        status: "unclear",
        quote: cleanLine(weakLines[0]),
        note: "Related experience mentioned, but not the specific requirement.",
      };
    return { criterionId: c.id, status: "missing", quote: "", note: "No evidence in the resume." };
  });

  const musts = items.filter((i) => rubric.criteria.find((c) => c.id === i.criterionId)?.type === "must");
  const covered = musts.filter((i) => i.status === "met").length;
  const summary =
    `${covered} of ${musts.length} must-haves clearly demonstrated` +
    (years ? ` with ${years} years of experience.` : ".") +
    " Scored by the offline demo engine.";

  return { name, email, headline, yearsExperience: years, summary, items };
}

/** ---------- Job posting + platforms (demo) ---------- */

const BIAS_RULES: { re: RegExp; issue: string; replacement: string }[] = [
  { re: /rock\s?star|ninja|guru|wizard/i, issue: "Gendered, exclusionary 'brogrammer' language that discourages many applicants.", replacement: "skilled engineer" },
  { re: /young( and)? energetic|young team|youthful|recent graduate only/i, issue: "Age-coded wording; can signal age discrimination.", replacement: "collaborative, motivated team" },
  { re: /digital native/i, issue: "Implies a preferred age group.", replacement: "comfortable with modern digital tools" },
  { re: /native english speaker/i, issue: "Excludes strong candidates on national origin; ask for the skill, not the origin.", replacement: "fluent written and spoken English" },
  { re: /work[- ]hard[- ]play[- ]hard/i, issue: "Culture phrase that signals long hours and a drinking culture.", replacement: "a supportive, results-focused culture" },
  { re: /\bhe\b|\bhis\b|\bhim\b/i, issue: "Gendered pronoun for the hire.", replacement: "they / you" },
  { re: /aggressive|dominant|competitive/i, issue: "Masculine-coded adjectives that reduce applications from women.", replacement: "ambitious, driven" },
  { re: /clean[- ]shaven|able-bodied|healthy/i, issue: "Physical requirement not tied to job duties.", replacement: "(remove)" },
];

function bullets(jd: string, headingRe: RegExp): string[] {
  const lines = jd.split("\n").map((l) => l.trim());
  const out: string[] = [];
  let on = false;
  for (const l of lines) {
    if (headingRe.test(l)) {
      on = true;
      continue;
    }
    if (on && /^[-*•]/.test(l)) out.push(l.replace(/^[-*•]\s*/, ""));
    else if (on && l && !/^[-*•]/.test(l)) on = false;
  }
  return out;
}

function neutralize(s: string): string {
  let out = s;
  for (const r of BIAS_RULES) out = out.replace(new RegExp(r.re.source, "gi"), r.replacement);
  return out;
}

export function platformsFor(rubric: Rubric, jd: string): Posting["platforms"] {
  const t = `${rubric.roleTitle} ${rubric.experienceLevel} ${jd}`.toLowerCase();
  const ai = /\b(ai|llm|machine learning|openai|gemini|claude)\b/.test(t);
  const remote = /remote/.test(t);
  const senior = /senior|lead|principal|7\+|8\+|10\+/.test(t);
  const junior = /intern|fresher|graduate|junior|entry/.test(t);
  const startup = /startup|agency|early[- ]stage|small team|0 to 1/.test(t);
  const list: Posting["platforms"] = [];
  list.push({
    name: "LinkedIn Jobs",
    fit: 5,
    why: "Largest reach for professional roles and strong filters by skill and experience.",
    angle: "Lead with the outcome the engineer will own and mention 'Remote' in the title.",
  });
  if (startup || ai)
    list.push({
      name: "Wellfound",
      fit: startup ? 5 : 4,
      why: "Candidates there actively want small-team, high-ownership roles, which matches a 0-to-1 brief.",
      angle: "Pitch scope and ownership over title; show the product and team size.",
    });
  if (ai || /typescript|react|python|node/.test(t))
    list.push({
      name: "GitHub + Hacker News 'Who is hiring'",
      fit: ai ? 5 : 4,
      why: "Reaches engineers who already build with AI tools and can show proof of work.",
      angle: "Link to a real problem or a small take-home; skip corporate language.",
    });
  if (junior || !senior)
    list.push({
      name: "Naukri / Internshala",
      fit: junior ? 5 : 3,
      why: "Deep Indian fresher and early-career pipeline with high application volume.",
      angle: "State learning path, stipend or salary range and the remote setup clearly.",
    });
  if (remote)
    list.push({
      name: "We Work Remotely / Remote OK",
      fit: 3,
      why: "Remote-first audience that filters out location-bound roles for you.",
      angle: "Mention time-zone overlap expectations and async communication.",
    });
  return list.sort((a, b) => b.fit - a.fit).slice(0, 4);
}

export function postingDemo(jd: string, rubric: Rubric): Posting {
  const flags: Posting["biasFlags"] = [];
  const sentences = jd.split(/(?<=[.!?\n])\s+/);
  for (const rule of BIAS_RULES) {
    const hit = sentences.find((s) => new RegExp(rule.re.source, "i").test(s));
    if (hit) {
      const phrase = new RegExp(rule.re.source, "i").exec(hit)?.[0] ?? hit;
      flags.push({ original: phrase, issue: rule.issue, replacement: rule.replacement });
    }
  }
  const must = rubric.criteria.filter((c) => c.type === "must").map((c) => neutralize(c.label));
  const nice = rubric.criteria.filter((c) => c.type === "nice").map((c) => neutralize(c.label));
  const duties = bullets(jd, /^what you'?ll do|^responsibilities/i).map(neutralize);
  return {
    title: `${rubric.roleTitle}${/remote/i.test(jd) ? " (Remote)" : ""}`,
    intro: neutralize(
      `${rubric.company ? rubric.company + " is hiring. " : ""}${rubric.summary} You will work closely with the people who use what you build.`
    ),
    responsibilities: duties.length ? duties : ["Own features from idea to production", "Collaborate with the team to understand real workflows"],
    requirements: must,
    niceToHave: nice,
    benefits: ["Fully remote with flexible hours", "High ownership from day one", "Learning budget for tools and courses"],
    closing:
      "We welcome applicants from all backgrounds. If you meet most of these requirements but not all, please still apply.",
    biasFlags: flags,
    platforms: platformsFor(rubric, jd),
  };
}
