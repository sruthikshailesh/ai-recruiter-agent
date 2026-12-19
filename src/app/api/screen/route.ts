import { RubricSchema } from "@/lib/schemas";
import { screenResume } from "@/lib/engine";
import { RateLimitError } from "@/lib/llm";

export async function POST(req: Request) {
  const body = await req.json();
  const rubric = RubricSchema.safeParse(body.rubric);
  if (!rubric.success || typeof body.text !== "string" || body.text.trim().length < 20)
    return Response.json({ error: "Invalid resume or scorecard." }, { status: 400 });
  try {
    return Response.json(await screenResume(body.text, rubric.data, Boolean(body.forceDemo)));
  } catch (e) {
    if (e instanceof RateLimitError)
      return Response.json({ error: "rate_limited" }, { status: 429 });
    return Response.json({ error: "Screening failed." }, { status: 500 });
  }
}
