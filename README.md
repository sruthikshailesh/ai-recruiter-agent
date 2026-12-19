# Shortlist: an evidence-grounded AI recruiter agent & resume audit workbench

**Live demo:** https://ai-recruiter-agent-zeta.vercel.app  
Built for the **SuperKreatives Buildathon** (AI-First Software Engineer / HR Agent brief).

Hiring teams drown in resumes and distrust black-box scores like "84% match". Shortlist replaces guesswork with an explicit, verifiable recruiting workflow:

**Dashboard → editable scorecard → batch screening with verbatim quote checks → ranked triage buckets → 4-stage Resume Audit Lab → bias-checked posting & distribution**

---

## Features

| View | What it does |
|---|---|
| **Dashboard** | Frosted-glass sidebar overview with live batch match gauge (`SemiArcGauge`), pipeline score distribution bar chart, quick-jump tool cards, recent resumes list, and an interactive workflow checklist. |
| **1. Scorecard** | Paste any JD. Shortlist drafts an editable rubric (must-haves, nice-to-haves, experience level, red flags) *before* anyone is scored. Adjust labels, interactive 1–5 weight bars, types, and keywords. |
| **2. Resumes** | Drag-and-drop PDF, DOCX, or TXT files, paste plain text, or load 12 sample resumes. Screened four at a time with live batch KPI counters and duplicate detection. |
| **3. Results** | Candidates land in **Shortlist**, **Maybe**, or **Archive**, ranked by deterministic match score with radial score rings. Expand any card for verbatim quotes verified against the resume text. Draft one-click **invite / clarifying / rejection** emails, generate a **hiring manager brief**, override buckets manually, or export CSV. |
| **4. Resume Audit Lab** | Deep, deterministic 4-stage review for any candidate: **(1) ATS & Parsing** (raw line-numbered text preview, multi-column/table/symbol traps, date consistency, section heading mapping, link/contact validation), **(2) JD Alignment** (role-level calibration + Demonstrated vs. Unshown/Skills-only vs. Missing), **(3) Content & Impact** (passive bullet flags, cliché/fluff detector, targeted quantification prompts, credibility checks), and **(4) Prioritized Fixes** (Critical / High-impact / Polish + side-by-side Before → After templates with honesty guardrails and zero fabricated metrics). |
| **5. Publish** | Generates an inclusive, bias-checked job posting with explicit `original → replacement` diffs, one-click LinkedIn plain-text and Markdown copy, and ranked distribution platform recommendations. |

---

## Why the results are trustworthy

- **Verbatim quote verification:** The model must return an exact quote for every criterion. Code checks that the quote literally appears in the resume text (`src/lib/scoring.ts`); otherwise, the claim is downgraded to `unclear`.
- **Scores are arithmetic, not opinions:** The LLM only outputs evidence labels (`met`, `partial`, `unclear`, `missing`, `flagged`). Weights and bucket rules run deterministically in code — editing a weight or moving a criterion **re-scores everyone instantly**.
- **Honesty guardrails:** In the Resume Audit Lab, bullet rewrites use explicit placeholders (`[ACTUAL METRIC]`, `[PRIMARY TOOL/STACK]`) instead of inventing fake metrics or inflating titles.
- **Prompt-injection & fairness guardrails:** Resumes and JDs are wrapped as untrusted data (`<resume>`, `<job_description>`), instructions inside resumes are ignored, protected traits are excluded from evaluation, and exclusionary JD wording is flagged and rewritten.

---

## Run locally

```bash
npm install
cp .env.example .env.local     # add GEMINI_API_KEY (optional)
npm run dev                    # http://localhost:3000
```

### Engine modes

- **Live AI mode:** Set `GEMINI_API_KEY` (from [Google AI Studio](https://aistudio.google.com/apikey)). Calls run server-side only; the key never reaches the browser. Default model is **`gemini-3.8-flash`** (override with `GEMINI_MODEL`). Outputs are validated with Zod; HTTP 429 rate limits back off and retry per resume before falling back gracefully.
- **Offline demo mode:** With no `GEMINI_API_KEY` (or when **Force offline demo** is toggled in the sidebar), the app runs on deterministic keyword rules using the exact same verified-evidence contract. The bottom-left sidebar badge always shows which engine is active.

Verify your live key against the app's prompts and schemas:

```bash
GEMINI_API_KEY=your_key npm run live-check
```

### Deploy

Import the repository in Vercel and add `GEMINI_API_KEY` as an environment variable. No database or login setup is required for the buildathon demo.

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Standard Next.js commands |
| `npm run lint` | ESLint checks |
| `npm run smoke` | Offline test: screens 12 sample resumes and verifies every quote is matched |
| `npm run live-check` | Tests rubric, screening, and posting against the real Gemini API |

---

## Project layout

```text
src/lib/schemas.ts        Zod schemas shared across prompts, API routes, and UI
src/lib/scoring.ts        Quote verification, deterministic scoring, bucket rules, instant re-scoring
src/lib/resume-audit.ts   Deterministic 4-stage ATS parser, JD alignment, impact & rewrite engine
src/lib/engine.ts         Prompts and live/demo routing (rubric, screen, email, brief, publish)
src/lib/llm.ts            Gemini wrapper (gemini-3.8-flash), JSON schema output, retries
src/lib/demo.ts           Offline demo engine and platform recommendation rules
src/lib/sample.ts         Sample JD (intentionally biased), pre-built rubric, 12 fictional resumes
src/lib/store.ts          Browser localStorage state hook and API helper
src/app/api/*             Server routes: parse, rubric, screen, email, brief, publish, status
src/components/*          Frosted-glass dashboard shell, UI primitives, and workflow views
```

---

## Bucket rules

- **Archive:** 2+ must-haves missing, or score below 40.
- **Shortlist:** every must-have has evidence (at most one thin), score ≥ 70, zero red flags.
- **Maybe:** everything else, listing specific gaps to clarify.

Must-haves count double. Each red flag deducts 10 points and blocks the shortlist.

---

## Known limits & production roadmap

- **Current limits:** Scanned/image-only PDFs are not OCR'd; state lives per-browser in `localStorage` (no login wall so judges can test immediately, and no candidate data is persisted on a server); posting to job boards is manual copy-paste; sample resumes are fictional.
- **Production roadmap:** Workspace auth + Postgres/Supabase persistence, team roles & shared pipelines, server-side rate limiting on `/api/*`, OCR support for image PDFs, and direct ATS webhooks.
