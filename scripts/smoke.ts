// Offline smoke test: runs the whole screening pipeline on the sample data with the demo engine.
// Usage: npm run smoke
import { SAMPLE_JD, SAMPLE_RESUMES } from "../src/lib/sample";
import { extractRubricDemo, evaluateDemo } from "../src/lib/demo";
import { verifyEvidence, scoreCandidate } from "../src/lib/scoring";

const rubric = extractRubricDemo(SAMPLE_JD);
console.log(`Rubric: ${rubric.roleTitle} (${rubric.criteria.length} criteria)\n`);

const rows = SAMPLE_RESUMES.map((r) => {
  const raw = evaluateDemo(r.text, rubric);
  const ev = verifyEvidence(raw, rubric, r.text);
  const s = scoreCandidate(ev);
  const unverified = ev.filter((e) => e.quote && !e.quoteVerified).length;
  return { name: raw.name, score: s.score, bucket: s.bucket, unverified, reason: s.reason };
}).sort((a, b) => b.score - a.score);

for (const r of rows)
  console.log(`${String(r.score).padStart(3)}  ${r.bucket.padEnd(9)} ${r.name.padEnd(18)} unverified=${r.unverified}  ${r.reason}`);

const bad = rows.filter((r) => r.unverified > 0);
if (bad.length) { console.error("FAIL: demo engine produced unverifiable quotes"); process.exit(1); }
console.log("\nOK");
