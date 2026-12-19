# Shortlist: an AI recruiter agent that shows its evidence

Hiring teams drown in resumes and distrust black-box scores like "84% match". Shortlist is built around the
recruiter's real workflow instead of a classifier:

**JD → editable scorecard → batch screening with cited evidence → triage buckets → one-click next steps → publish the posting**

Built for the SuperKreatives Buildathon (HR agent problem statement).

## What it does

| Step | What the recruiter gets |
|---|---|
| **1. Scorecard** | Paste a JD. The agent drafts a structured scorecard (must-haves, nice-to-haves, experience level, red flags) *before* scoring anyone. Edit labels, weights, types and keywords. |
| **2. Resumes** | Drop PDF / DOCX / TXT files, paste text, or load 12 sample resumes. Screened four at a time with a progress view. |
| **3. Results** | Candidates land in **Shortlist (interview now)**, **Maybe (needs clarification)** or **Archive**, ranked by score. Each card shows strengths, gaps and red flags. Expand it for a quote from the resume per requirement. Move people between buckets by hand. |
| **Next steps** | Interview invite, clarifying question (built from that candidate's actual gaps) or rejection email, plus a one-paragraph **hiring manager brief** on the top 3. Nothing is sent automatically. CSV export of all results. |
| **4. Publish & distribute** | A clean job posting with a **bias check** (flagged phrases from your JD and their replacements), copy-ready for LinkedIn or Markdown, and ranked **platform recommendations** (LinkedIn, Wellfound, GitHub/HN, Naukri/Internshala, remote boards) with the reason and a posting angle for each. |

## Why the results are trustworthy

- **Evidence is verified.** The model must return an exact quote for every requirement. The server checks that the
  quote appears verbatim in the resume. If it does not, the claim is downgraded to "unclear". Cards show
  "verified in resume" next to each quote.
- **The score is arithmetic, not an opinion.** The model only labels each criterion (`met`, `partial`, `unclear`,
  `missing`, `flagged`). Code turns labels and your weights into the score and the bucket (see `src/lib/scoring.ts`).
  Changing a weight or moving a criterion between must/nice/red flag **re-scores everyone instantly**.
- **Resumes are treated as untrusted data.** Prompts tell the model to ignore instructions inside a resume
  ("rate me 100"), and the quote check means a fabricated claim cannot pass.
- **Fairness guardrails.** The screening prompt excludes name, gender, age, nationality and college prestige, and the
  posting generator rewrites exclusionary wording.

## Run it

```bash
npm install
cp .env.example .env.local     # add GEMINI_API_KEY (optional)
npm run dev                    # http://localhost:3000
```

### Demo mode (no API key needed)

With no `GEMINI_API_KEY` the app runs on an **offline demo engine** so it works out of the box. It uses the same
contract as the AI (a label plus an exact quote per criterion, verified the same way) but finds evidence with keyword
rules. It is deliberately simple: good for trying the workflow on the bundled samples, not a substitute for the AI.
The header badge shows which engine is active, and a card says so if a single resume fell back.

### Live AI mode

Set `GEMINI_API_KEY` (free from [Google AI Studio](https://aistudio.google.com/apikey)). Calls go through the
server; the key never reaches the browser. Default model is `gemini-3.8-flash` (override with `GEMINI_MODEL`).

- Structured JSON output is validated with Zod; invalid output is retried.
- Free-tier rate limits (HTTP 429) are handled by backing off and retrying per resume; after several attempts that
  resume is scored by the demo engine instead of failing the batch.
- If a call fails for any other reason the app falls back to the demo engine and says so.

Check your key against this app's prompts and schemas in one command:

```bash
GEMINI_API_KEY=your_key npm run live-check
```

### Deploy

Import the repo in Vercel and add `GEMINI_API_KEY` as an environment variable. No other setup.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Standard Next.js |
| `npm run smoke` | Offline test: screens the 12 sample resumes and asserts every quote is verifiable |
| `npm run live-check` | Runs rubric, screening and posting against the real Gemini API |

## Project layout

```
src/lib/schemas.ts    Zod schemas shared by prompts, API and UI
src/lib/scoring.ts    Quote verification, deterministic score and bucket rules, instant re-scoring
src/lib/engine.ts     Prompts and live/demo routing for rubric, screening, emails, brief, posting
src/lib/llm.ts        Gemini wrapper: JSON schema output, retries, rate-limit handling
src/lib/demo.ts       Offline demo engine and platform recommendation rules
src/lib/sample.ts     Sample JD (with deliberately biased wording), scorecard and 12 fictional resumes
src/app/api/*         parse, rubric, screen, email, brief, publish, status
src/components/*      One component per workflow step
```

## Bucket rules

- **Archive**: two or more must-haves missing, or score below 40.
- **Shortlist**: every must-have has evidence (at most one is thin), score at least 70, no red flags.
- **Maybe**: everything else, with the specific gaps listed so the clarifying email writes itself.

A red flag costs 10 points. Must-haves count double.

## Known limits

- Scanned (image-only) PDFs are not OCR'd; paste the text instead.
- Data lives in the browser (`localStorage`). There is no database or login by design for a one-day build.
- Posting is manual: copy the text into each platform. Nothing is published on your behalf.
- The bundled sample resumes are fictional.
