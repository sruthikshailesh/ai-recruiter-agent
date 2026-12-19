import type { Candidate, Criterion, Rubric } from "./schemas";

export type RoleLevel = "intern" | "junior" | "mid" | "senior" | "fde";

export type Severity = "critical" | "high" | "polish";

export type AuditFinding = {
  id: string;
  stage: "ats" | "alignment" | "impact" | "credibility";
  severity: Severity;
  title: string;
  detail: string;
  excerpt?: string;
  fix: string;
};

export type ExtractedLink = {
  kind: "email" | "phone" | "github" | "linkedin" | "url";
  value: string;
  status: "clean" | "warn";
  note: string;
};

export type SectionCheck = {
  found: string;
  standard: string | null;
  status: "standard" | "nonstandard";
};

export type SkillAlignment = {
  criterionId: string;
  label: string;
  type: "must" | "nice";
  weight: number;
  state: "demonstrated" | "unshown" | "missing";
  matchedTerms: string[];
  suggestion: string;
};

export type BulletAudit = {
  id: string;
  original: string;
  issues: ("passive" | "unquantified" | "cliche" | "vague")[];
  actionVerbFound?: string;
  quantPrompt: string;
  rewrite: string;
  whyStronger: string;
  severity: Severity;
};

export type ResumeAuditReport = {
  roleLevel: RoleLevel;
  wordCount: number;
  lineCount: number;
  estPages: number;
  targetPages: number;
  rawText: string;
  atsTraps: { label: string; detail: string; severity: Severity }[];
  dateFormats: { kind: string; count: number; samples: string[] }[];
  dateConsistent: boolean;
  sections: SectionCheck[];
  links: ExtractedLink[];
  alignment: SkillAlignment[];
  bullets: BulletAudit[];
  cliches: { phrase: string; context: string }[];
  credibility: {
    hasTechSpecificity: boolean;
    hasQuantifiedBullets: boolean;
    hasVerifiableLinks: boolean;
    techCount: number;
    quantifiedCount: number;
    totalBullets: number;
  };
  findings: AuditFinding[];
  counts: { critical: number; high: number; polish: number };
};

export const ROLE_LEVEL_META: Record<
  RoleLevel,
  { label: string; targetPages: number; maxWords: number; expectation: string }
> = {
  intern: {
    label: "SWE Intern",
    targetPages: 1,
    maxWords: 550,
    expectation: "Focuses on coursework, shipped side projects, GitHub links, and core CS/stack fundamentals.",
  },
  junior: {
    label: "Junior / New Grad",
    targetPages: 1,
    maxWords: 650,
    expectation: "Expects 1-page scannability, hands-on project ownership, and concrete tool usage over tenure.",
  },
  mid: {
    label: "Mid-level",
    targetPages: 1,
    maxWords: 900,
    expectation: "Expects end-to-end feature delivery, production systems, and measurable engineering outcomes.",
  },
  senior: {
    label: "Senior / Staff",
    targetPages: 2,
    maxWords: 1250,
    expectation: "Expects architecture decisions, cross-team scope, mentoring, and reliability/business impact.",
  },
  fde: {
    label: "Forward-Deployed",
    targetPages: 1,
    maxWords: 900,
    expectation: "Balances rapid 0-to-1 shipping, integrations, stakeholder communication, and customer outcomes.",
  },
};

export function inferRoleLevel(rubric: Rubric | null): RoleLevel {
  if (!rubric) return "mid";
  const text = `${rubric.roleTitle} ${rubric.experienceLevel}`.toLowerCase();
  if (/forward[- ]deployed|fde|solutions engineer|customer engineer/.test(text)) return "fde";
  if (/intern|co-?op|fellow/.test(text)) return "intern";
  if (/new grad|entry|junior|0[- ]1|0[- ]2/.test(text)) return "junior";
  if (/staff|principal|lead|senior|sr\.?|[5-9]\+|10\+/.test(text)) return "senior";
  return "mid";
}

const STANDARD_SECTIONS: Record<string, string> = {
  experience: "Experience",
  "work experience": "Experience",
  "professional experience": "Experience",
  employment: "Experience",
  projects: "Projects",
  "selected projects": "Projects",
  "personal projects": "Projects",
  education: "Education",
  skills: "Skills",
  "technical skills": "Skills",
  summary: "Summary",
  "professional summary": "Summary",
  profile: "Summary",
  certifications: "Certifications",
  publications: "Publications",
  awards: "Awards",
};

const NONSTANDARD_SECTION_MAP: { re: RegExp; suggest: string }[] = [
  { re: /^(what i('ve| have) built|my work|portfolio pieces|builds|creations)$/i, suggest: "Projects" },
  { re: /^(tech arsenal|toolbox|tools & toys|stack|superpowers|core competencies)$/i, suggest: "Skills" },
  { re: /^(my story|about me|who i am|elevator pitch|bio)$/i, suggest: "Summary" },
  { re: /^(career journey|track record|where i('ve| have) been|roles)$/i, suggest: "Experience" },
  { re: /^(academics|schooling|learning)$/i, suggest: "Education" },
];

const SHORTENERS = /\b(bit\.ly|tinyurl\.com|t\.co|lnkd\.in|goo\.gl|ow\.ly|rb\.gy|shorturl\.at)\b/i;

const PASSIVE_PATTERNS = [
  /\bworked on\b/i,
  /\bresponsible for\b/i,
  /\bhelped( to| with)?\b/i,
  /\bassisted( in| with)?\b/i,
  /\bparticipated in\b/i,
  /\btasked with\b/i,
  /\binvolved in\b/i,
  /\bhandled\b/i,
  /\bsupported\b/i,
  /\bcontributed to\b/i,
  /\bwas part of\b/i,
  /\bduties included\b/i,
];

const CLICHE_PHRASES = [
  "team player",
  "hardworking",
  "hard-working",
  "results-driven",
  "results oriented",
  "self-starter",
  "detail-oriented",
  "detail oriented",
  "go-getter",
  "synergy",
  "dynamic",
  "passionate about",
  "proven track record",
  "fast learner",
  "quick learner",
  "think outside the box",
  "rockstar",
  "ninja",
  "guru",
  "wear many hats",
  "excellent communication skills",
  "strong work ethic",
  "highly motivated",
  "natural leader",
];

const STRONG_TECH_TERMS = [
  "typescript", "javascript", "python", "go", "rust", "java", "c++", "sql", "postgres",
  "postgresql", "mysql", "redis", "mongodb", "react", "next.js", "nextjs", "node.js",
  "nodejs", "fastapi", "django", "flask", "express", "graphql", "rest", "grpc", "docker",
  "kubernetes", "terraform", "aws", "gcp", "azure", "vercel", "ci/cd", "github actions",
  "openai", "gemini", "claude", "llm", "rag", "langchain", "embeddings", "vector", "n8n",
  "zapier", "stripe", "kafka", "rabbitmq", "tailwind", "prisma", "drizzle", "supabase",
];

const QUANT_RE = /(\b\d+(\.\d+)?\s*(%|x|ms|s|sec|mins?|hrs?|hours?|days?|k|m|b|\+|users?|requests?|req\/s|routes?|clients?|pipelines?|customers?|teams?|engineers?|deploys?|endpoints?)\b|\$\s?\d|\b\d{1,3}(,\d{3})+\b|\b\d+→\d+\b)/i;

function splitSections(text: string): {
  headerLines: string[];
  sections: { heading: string; lines: string[]; isSkills: boolean }[];
} {
  const lines = text.split(/\r?\n/);
  const headerLines: string[] = [];
  const sections: { heading: string; lines: string[]; isSkills: boolean }[] = [];
  let current: { heading: string; lines: string[]; isSkills: boolean } | null = null;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const clean = trimmed.replace(/[:\-_=]+$/, "").trim();
    const isShort = clean.length >= 3 && clean.length <= 36;
    const looksLikeHeading =
      isShort &&
      !/^[-•*▪◦]/.test(trimmed) &&
      (Boolean(STANDARD_SECTIONS[clean.toLowerCase()]) ||
        NONSTANDARD_SECTION_MAP.some((m) => m.re.test(clean)) ||
        /^[A-Z][A-Z\s&/]{2,}$/.test(clean));

    if (looksLikeHeading) {
      current = {
        heading: clean,
        lines: [],
        isSkills: /skill|stack|toolbox|arsenal|competenc|technolog/i.test(clean),
      };
      sections.push(current);
    } else if (current) {
      current.lines.push(trimmed);
    } else {
      headerLines.push(trimmed);
    }
  }
  return { headerLines, sections };
}

function detectDateFormats(text: string) {
  const patterns: { kind: string; re: RegExp }[] = [
    { kind: "Mon YYYY", re: /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+20\d{2}\b/gi },
    { kind: "MM/YYYY", re: /\b(?:0?[1-9]|1[0-2])\/20\d{2}\b/g },
    { kind: "YYYY-MM", re: /\b20\d{2}-(?:0[1-9]|1[0-2])\b/g },
    { kind: "Year only range", re: /\b(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|present|current)\b/gi },
  ];

  const found: { kind: string; count: number; samples: string[] }[] = [];
  for (const p of patterns) {
    const matches = text.match(p.re) ?? [];
    if (matches.length > 0) {
      found.push({
        kind: p.kind,
        count: matches.length,
        samples: Array.from(new Set(matches)).slice(0, 3),
      });
    }
  }
  return found;
}

function extractLinks(text: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();

  const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  for (const e of emails) {
    if (seen.has(e.toLowerCase())) continue;
    seen.add(e.toLowerCase());
    const weird = /noreply|example\.com/i.test(e);
    links.push({
      kind: "email",
      value: e,
      status: weird ? "warn" : "clean",
      note: weird ? "Looks like a placeholder or no-reply address." : "Parseable contact email.",
    });
  }

  const phones = text.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g) ?? [];
  for (const p of phones) {
    if (seen.has(p)) continue;
    seen.add(p);
    links.push({ kind: "phone", value: p, status: "clean", note: "Phone number detected." });
  }

  const urlMatches =
    text.match(/(?:https?:\/\/)?(?:www\.)?(?:github\.com|linkedin\.com|bit\.ly|tinyurl\.com|t\.co|lnkd\.in|[a-z0-9-]+\.(?:dev|io|app|me|com|org|ai|net))(?:\/[^\s,;)]*)?/gi) ??
    [];

  for (const raw of urlMatches) {
    const val = raw.replace(/[.,;)]+$/, "");
    if (val.includes("@")) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    // Skip bare tech names like Next.js or Node.js (they won't match TLDs) and email domains
    if (emails.some((e) => e.toLowerCase().endsWith(key))) continue;
    seen.add(key);

    const isShort = SHORTENERS.test(val);
    const hasProto = /^https?:\/\//i.test(val);
    const isGithub = /github\.com/i.test(val);
    const isLinkedin = /linkedin\.com/i.test(val);
    const kind: ExtractedLink["kind"] = isGithub ? "github" : isLinkedin ? "linkedin" : "url";

    let status: "clean" | "warn" = "clean";
    let note = "Clean, recognizable URL.";
    if (isShort) {
      status = "warn";
      note = "Shortened URL — replace with the full destination link for trust and ATS parsing.";
    } else if (!hasProto) {
      status = "warn";
      note = "Missing https:// — ensure the link is hyperlinked, not plain text.";
    } else if (isGithub && val.replace(/https?:\/\/(www\.)?github\.com\/?/i, "").length < 2) {
      status = "warn";
      note = "Points to github.com root instead of a specific profile or repository.";
    } else if (isGithub) {
      note = "Verifiable GitHub profile/repo link.";
    } else if (isLinkedin) {
      note = "LinkedIn profile link detected.";
    }

    links.push({ kind, value: val, status, note });
  }

  return links;
}

function domainQuantPrompt(bullet: string): string {
  const b = bullet.toLowerCase();
  if (/llm|openai|gemini|claude|rag|prompt|embedding|agent|chatbot/.test(b)) {
    return "What eval metric, latency, token/cost reduction, or number of real users/queries did this AI feature handle?";
  }
  if (/api|backend|endpoint|microservice|server|rest|graphql|grpc|webhook/.test(b)) {
    return "How many routes/endpoints or requests did this handle, and did response latency or error rate improve?";
  }
  if (/sql|postgres|mysql|mongo|database|query|index|cache|redis/.test(b)) {
    return "How many rows/records were involved, or how much faster did queries run after caching/indexing?";
  }
  if (/react|next|frontend|ui|dashboard|component|page|css|tailwind/.test(b)) {
    return "Did this improve load time, Lighthouse score, conversion, or how many internal/external users used it?";
  }
  if (/automat|n8n|zapier|workflow|pipeline|script|cron|ci\/cd|deploy/.test(b)) {
    return "How many hours per week or manual steps did this save, and how frequently did the pipeline run?";
  }
  return "What concrete scope or outcome proves this worked (users served, time saved, volume processed, or delivery speed)?";
}

function buildHonestRewrite(bullet: string): { rewrite: string; why: string } {
  const stripped = bullet
    .replace(/^[-•*▪◦]\s*/, "")
    .replace(/^(worked on|was responsible for|responsible for|helped (to |with )?|assisted (in |with )?|participated in|tasked with|involved in|handled|supported|contributed to|was part of|duties included)\s+/i, "")
    .trim();

  const lower = stripped.toLowerCase();
  let lead = "Built";
  if (/api|backend|service|endpoint|database|pipeline|system/.test(lower)) lead = "Engineered";
  else if (/automat|workflow|script|ci\/cd|deploy/.test(lower)) lead = "Automated";
  else if (/ui|dashboard|interface|frontend|component/.test(lower)) lead = "Shipped";
  else if (/test|bug|fix|perf|optim|latenc/.test(lower)) lead = "Improved";
  else if (/lead|mentor|review|design|arch/.test(lower)) lead = "Designed";

  const body = stripped.length > 0 ? stripped.charAt(0).toLowerCase() + stripped.slice(1).replace(/\.$/, "") : "the feature";
  const hasTech = STRONG_TECH_TERMS.some((t) => lower.includes(t));
  const techSlot = hasTech ? "" : " using [PRIMARY TOOL/STACK]";
  const outcomeSlot = QUANT_RE.test(bullet)
    ? ""
    : ", resulting in [ACTUAL METRIC — e.g., users, latency, or hours saved]";

  return {
    rewrite: `${lead} ${body}${techSlot}${outcomeSlot}.`,
    why: "Replaces passive phrasing with a direct ownership verb and leaves explicit placeholders so you fill in real facts — never invented numbers.",
  };
}

function extractBullets(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const explicit = lines.filter((l) => /^[-•*▪◦]\s+/.test(l) && l.length > 24);
  if (explicit.length >= 2) return explicit.map((l) => l.replace(/^[-•*▪◦]\s+/, "")).slice(0, 12);

  // Fallback for plain-text resumes without bullet glyphs: pick action/work sentences
  return lines
    .filter((l) => l.length >= 36 && l.length <= 240 && !/@|https?:\/\//.test(l) && !/^(skills|experience|education|projects|summary)\b/i.test(l))
    .filter((l) => /\b(built|worked|responsible|helped|assisted|shipped|created|developed|designed|managed|automated|led|maintained|implemented|supported|contributed)\b/i.test(l))
    .slice(0, 10);
}

function checkCriterionAlignment(
  c: Criterion,
  experienceText: string,
  skillsOnlyText: string,
  evidenceStatus?: string
): SkillAlignment {
  const expLow = experienceText.toLowerCase();
  const sklLow = skillsOnlyText.toLowerCase();
  const terms = c.keywords.filter((k) => k.trim().length > 0);

  if (c.minYears !== undefined && terms.length === 0) {
    const met = evidenceStatus === "met";
    return {
      criterionId: c.id,
      label: c.label,
      type: c.type === "must" ? "must" : "nice",
      weight: c.weight,
      state: met ? "demonstrated" : evidenceStatus === "partial" || evidenceStatus === "unclear" ? "unshown" : "missing",
      matchedTerms: [],
      suggestion: met
        ? "Experience duration is clearly supported by your timeline."
        : "Make exact date ranges visible on every role so experience length adds up automatically.",
    };
  }

  const inExp = terms.filter((t) => expLow.includes(t.toLowerCase()));
  const inSkills = terms.filter((t) => sklLow.includes(t.toLowerCase()));

  if (inExp.length > 0 || evidenceStatus === "met") {
    return {
      criterionId: c.id,
      label: c.label,
      type: c.type === "must" ? "must" : "nice",
      weight: c.weight,
      state: "demonstrated",
      matchedTerms: Array.from(new Set([...inExp, ...inSkills])).slice(0, 5),
      suggestion: "Shown in work/project context — keep the specific outcome visible near the top of that bullet.",
    };
  }

  if (inSkills.length > 0 || evidenceStatus === "partial") {
    return {
      criterionId: c.id,
      label: c.label,
      type: c.type === "must" ? "must" : "nice",
      weight: c.weight,
      state: "unshown",
      matchedTerms: inSkills.slice(0, 5),
      suggestion: `Listed in Skills (${inSkills.slice(0, 3).join(", ") || "mentioned"}) but not demonstrated in an Experience/Project bullet. Add it to the project where you genuinely used it — don't fabricate.`,
    };
  }

  return {
    criterionId: c.id,
    label: c.label,
    type: c.type === "must" ? "must" : "nice",
    weight: c.weight,
    state: "missing",
    matchedTerms: [],
    suggestion:
      terms.length > 0
        ? `No evidence of ${terms.slice(0, 3).join(" / ")} found. If you have used it, surface it in a bullet; if not, treat it as a real gap.`
        : "No direct evidence found for this requirement.",
  };
}

export function runResumeAudit(
  candidate: Candidate,
  rubric: Rubric | null,
  overrideLevel?: RoleLevel
): ResumeAuditReport {
  const rawText = candidate.text ?? "";
  const roleLevel = overrideLevel ?? inferRoleLevel(rubric);
  const levelMeta = ROLE_LEVEL_META[roleLevel];

  const words = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;
  const lines = rawText.split(/\r?\n/);
  const estPages = Math.max(1, Math.round((words / 460) * 10) / 10);

  const { sections: parsedSections } = splitSections(rawText);
  const skillsOnlyText = parsedSections.filter((s) => s.isSkills).map((s) => s.lines.join("\n")).join("\n");
  const experienceText = parsedSections
    .filter((s) => !s.isSkills)
    .map((s) => s.lines.join("\n"))
    .join("\n") || rawText;

  // 1. ATS traps
  const atsTraps: ResumeAuditReport["atsTraps"] = [];
  const multiColLines = lines.filter((l) => /\t{2,}| {5,}|\s\|\s.*\s\|\s/.test(l));
  if (multiColLines.length >= 2) {
    atsTraps.push({
      label: "Possible multi-column or table layout",
      detail: `${multiColLines.length} lines show wide column gaps, tabs, or pipe-separated tables. Many ATS parsers read across rows and scramble text order.`,
      severity: "critical",
    });
  }
  const weirdChars = rawText.match(/[│┤┐└┴┬├─┼═║╔╗╚╝▪▸◆★☆✓✔✦]/g) ?? [];
  if (weirdChars.length >= 4) {
    atsTraps.push({
      label: "Decorative symbols or box-drawing characters",
      detail: `Detected ${weirdChars.length} graphic/symbol glyphs. Replace custom icons with plain ASCII hyphens or standard bullets.`,
      severity: "polish",
    });
  }
  if (/page\s+\d+\s+of\s+\d+|confidential|curriculum vitae/i.test(rawText)) {
    atsTraps.push({
      label: "Header/footer artifact in parsed text",
      detail: "Page numbers or document footers bled into the extracted body text. Avoid placing critical contact info inside PDF headers/footers.",
      severity: "high",
    });
  }
  if (rawText.trim().length > 0 && rawText.trim().length < 220) {
    atsTraps.push({
      label: "Very little selectable text extracted",
      detail: "Short text output often means a graphic/Canva/SVG resume that ATS parsers cannot read. Export real selectable text instead.",
      severity: "critical",
    });
  }

  // Section naming checks
  const sections: SectionCheck[] = parsedSections.map((s) => {
    const std = STANDARD_SECTIONS[s.heading.toLowerCase()];
    if (std) return { found: s.heading, standard: std, status: "standard" };
    const mapped = NONSTANDARD_SECTION_MAP.find((m) => m.re.test(s.heading));
    return {
      found: s.heading,
      standard: mapped?.suggest ?? null,
      status: mapped ? "nonstandard" : "standard",
    };
  });

  // Date consistency
  const dateFormats = detectDateFormats(rawText);
  const dateConsistent = dateFormats.length <= 1;

  // Links & contact
  const links = extractLinks(rawText);
  const hasEmail = links.some((l) => l.kind === "email");
  const hasGithubOrPortfolio = links.some((l) => l.kind === "github" || l.kind === "url");

  // 2. JD Alignment
  const evMap = new Map((candidate.evidence ?? []).map((e) => [e.criterionId, e.status]));
  const alignment: SkillAlignment[] = (rubric?.criteria ?? [])
    .filter((c) => c.type !== "red_flag")
    .sort((a, b) => (a.type === b.type ? b.weight - a.weight : a.type === "must" ? -1 : 1))
    .map((c) => checkCriterionAlignment(c, experienceText, skillsOnlyText, evMap.get(c.id)));

  // 3. Content & Impact Auditing
  const rawBullets = extractBullets(rawText);
  const bullets: BulletAudit[] = rawBullets.map((text, idx) => {
    const issues: BulletAudit["issues"] = [];
    const passiveMatch = PASSIVE_PATTERNS.map((re) => text.match(re)).find((m) => m !== null);
    if (passiveMatch) issues.push("passive");
    if (!QUANT_RE.test(text)) issues.push("unquantified");
    const lower = text.toLowerCase();
    if (CLICHE_PHRASES.some((p) => lower.includes(p))) issues.push("cliche");
    if (text.split(/\s+/).length < 7 && !STRONG_TECH_TERMS.some((t) => lower.includes(t))) {
      issues.push("vague");
    }
    const { rewrite, why } = buildHonestRewrite(text);
    const severity: Severity = issues.includes("passive")
      ? "high"
      : issues.includes("unquantified") || issues.includes("cliche")
        ? "polish"
        : "polish";

    return {
      id: `b-${idx}`,
      original: text,
      issues,
      actionVerbFound: passiveMatch?.[0],
      quantPrompt: domainQuantPrompt(text),
      rewrite,
      whyStronger: why,
      severity,
    };
  });

  // Clichés across full text
  const cliches: { phrase: string; context: string }[] = [];
  const lowerAll = rawText.toLowerCase();
  for (const phrase of CLICHE_PHRASES) {
    const idx = lowerAll.indexOf(phrase);
    if (idx !== -1) {
      const start = Math.max(0, idx - 24);
      const end = Math.min(rawText.length, idx + phrase.length + 28);
      cliches.push({ phrase, context: rawText.slice(start, end).replace(/\s+/g, " ").trim() });
    }
  }

  // Credibility snapshot
  const foundTech = STRONG_TECH_TERMS.filter((t) => lowerAll.includes(t));
  const quantifiedCount = rawBullets.filter((b) => QUANT_RE.test(b)).length;
  const credibility = {
    hasTechSpecificity: foundTech.length >= 4,
    hasQuantifiedBullets: quantifiedCount >= Math.max(1, Math.floor(rawBullets.length * 0.3)),
    hasVerifiableLinks: hasGithubOrPortfolio,
    techCount: foundTech.length,
    quantifiedCount,
    totalBullets: rawBullets.length,
  };

  // 4. Unified Prioritized Findings (Critical -> High -> Polish)
  const findings: AuditFinding[] = [];
  let fid = 1;
  const push = (f: Omit<AuditFinding, "id">) => findings.push({ id: `f-${fid++}`, ...f });

  for (const trap of atsTraps) {
    push({
      stage: "ats",
      severity: trap.severity,
      title: trap.label,
      detail: trap.detail,
      fix: "Use a single-column layout with standard selectable text and clean section headings.",
    });
  }

  if (!hasEmail) {
    push({
      stage: "ats",
      severity: "critical",
      title: "Missing contact email",
      detail: "No email address was parsed from the resume text.",
      fix: "Place a plain-text email at the top of the document body (not inside a graphic or PDF header).",
    });
  }

  if (words > levelMeta.maxWords) {
    push({
      stage: "ats",
      severity: roleLevel === "intern" || roleLevel === "junior" ? "high" : "polish",
      title: `Long for ${levelMeta.label} (~${words} words)`,
      detail: `Estimated ${estPages} page${estPages > 1 ? "s" : ""} vs. ${levelMeta.targetPages}-page norm for this level.`,
      fix: "Cut older/redundant bullets and keep the strongest evidence relevant to the target role.",
    });
  }

  if (!dateConsistent) {
    push({
      stage: "ats",
      severity: "polish",
      title: "Inconsistent date formats",
      detail: `Found ${dateFormats.length} different styles: ${dateFormats.map((d) => d.kind).join(", ")}.`,
      fix: "Standardize every role and project to one format (e.g., Mon YYYY – Mon YYYY).",
    });
  }

  for (const sec of sections.filter((s) => s.status === "nonstandard")) {
    push({
      stage: "ats",
      severity: "high",
      title: `Non-standard section heading: "${sec.found}"`,
      detail: `Parsers and skimming recruiters expect conventional labels instead of "${sec.found}".`,
      fix: sec.standard ? `Rename "${sec.found}" to "${sec.standard}".` : "Use standard headings like Experience, Projects, Skills, Education.",
    });
  }

  for (const l of links.filter((x) => x.status === "warn")) {
    push({
      stage: "ats",
      severity: "polish",
      title: `Link issue: ${l.value}`,
      detail: l.note,
      fix: "Use a full, clean https:// URL pointing directly to your profile or live work.",
    });
  }

  const missingMusts = alignment.filter((a) => a.type === "must" && a.state === "missing");
  for (const m of missingMusts) {
    push({
      stage: "alignment",
      severity: "critical",
      title: `Missing hard requirement: ${m.label}`,
      detail: m.suggestion,
      fix: "Only add this if you genuinely have experience with it — otherwise address adjacent skills honestly.",
    });
  }

  const unshownMusts = alignment.filter((a) => a.type === "must" && a.state === "unshown");
  for (const u of unshownMusts) {
    push({
      stage: "alignment",
      severity: "high",
      title: `Unshown skill (listed only): ${u.label}`,
      detail: u.suggestion,
      fix: "Move the skill from a bare Skills list into a real project/experience bullet explaining how you used it.",
    });
  }

  const passiveBullets = bullets.filter((b) => b.issues.includes("passive"));
  if (passiveBullets.length > 0) {
    push({
      stage: "impact",
      severity: "high",
      title: `${passiveBullets.length} passive / task-based bullet${passiveBullets.length > 1 ? "s" : ""}`,
      detail: "Phrases like 'worked on' or 'responsible for' obscure what you personally built and owned.",
      excerpt: passiveBullets[0].original,
      fix: "Rewrite using Action Verb + Technical Context/Tool + Real Outcome (see Side-by-Side Rewrites below).",
    });
  }

  if (cliches.length > 0) {
    push({
      stage: "impact",
      severity: "polish",
      title: `${cliches.length} cliché / filler phrase${cliches.length > 1 ? "s" : ""}`,
      detail: `Found: ${cliches.slice(0, 4).map((c) => `"${c.phrase}"`).join(", ")}.`,
      fix: "Delete generic soft-skill labels and replace them with concrete shipped proof.",
    });
  }

  if (!hasGithubOrPortfolio && (roleLevel === "intern" || roleLevel === "junior" || roleLevel === "mid" || roleLevel === "fde")) {
    push({
      stage: "credibility",
      severity: "high",
      title: "No verifiable GitHub or portfolio link",
      detail: `For ${levelMeta.label} roles, links to live work or code strongly boost recruiter credibility.`,
      fix: "Add a clean GitHub, demo, or portfolio URL in the header.",
    });
  }

  const order: Record<Severity, number> = { critical: 0, high: 1, polish: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    roleLevel,
    wordCount: words,
    lineCount: lines.length,
    estPages,
    targetPages: levelMeta.targetPages,
    rawText,
    atsTraps,
    dateFormats,
    dateConsistent,
    sections,
    links,
    alignment,
    bullets,
    cliches,
    credibility,
    findings,
    counts: {
      critical: findings.filter((f) => f.severity === "critical").length,
      high: findings.filter((f) => f.severity === "high").length,
      polish: findings.filter((f) => f.severity === "polish").length,
    },
  };
}
