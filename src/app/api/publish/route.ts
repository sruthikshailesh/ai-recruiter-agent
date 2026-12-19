import { RubricSchema } from "@/lib/schemas";
import { buildPosting } from "@/lib/engine";

export async function POST(req: Request) {
  const body = await req.json();
  const rubric = RubricSchema.safeParse(body.rubric);
  if (!rubric.success || typeof body.jd !== "string")
    return Response.json({ error: "Invalid request." }, { status: 400 });
  return Response.json(await buildPosting(body.jd.slice(0, 20000), rubric.data, Boolean(body.forceDemo)));
}
