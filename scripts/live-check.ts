// Verifies your Gemini key works with this app's prompts and schemas.
// Usage:  GEMINI_API_KEY=your_key npm run live-check
import { SAMPLE_JD, SAMPLE_RESUMES } from "../src/lib/sample";
import { buildRubric, screenResume, buildPosting } from "../src/lib/engine";
import { applyEvaluation } from "../src/lib/scoring";
import { liveAvailable, modelName } from "../src/lib/llm";

if (!liveAvailable()) {
  console.error("Set GEMINI_API_KEY first (free key: https://aistudio.google.com/apikey)");
  process.exit(1);
}
console.log(`Model: ${modelName()}\n`);

async function main() {

  const r = await buildRubric(SAMPLE_JD);
  console.log(`1. Rubric         engine=${r.engine} criteria=${r.rubric.criteria.length} ${r.warning ?? ""}`);

  const text = SAMPLE_RESUMES[0].text;
  const s = await screenResume(text, r.rubric);
  const c = applyEvaluation({ id: "x", text, status: "pending" }, s.raw, r.rubric, s.engine);
  const bad = (c.evidence ?? []).filter((e) => e.quote && !e.quoteVerified).length;
  console.log(`2. Screen resume  engine=${s.engine} name=${c.name} score=${c.score} bucket=${c.bucket} unverifiedQuotes=${bad}`);

  const p = await buildPosting(SAMPLE_JD, r.rubric);
  console.log(`3. Posting        engine=${p.engine} biasFlags=${p.posting.biasFlags.length} platforms=${p.posting.platforms.length} ${p.warning ?? ""}`);

  const allLive = r.engine === "live" && s.engine === "live" && p.engine === "live";
  console.log(allLive ? "\nLIVE OK: all three steps used Gemini." : "\nFell back to the demo engine on at least one step. See warnings above.");
  process.exit(allLive ? 0 : 2);

}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
