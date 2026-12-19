import { RubricSchema } from "@/lib/schemas";
import { draftBrief } from "@/lib/engine";

export async function POST(req: Request) {
  const body = await req.json();
  const rubric = RubricSchema.safeParse(body.rubric);
  if (!rubric.success || !Array.isArray(body.top))
    return Response.json({ error: "Invalid request." }, { status: 400 });
  return Response.json(await draftBrief(body.top.slice(0, 3), rubric.data, Boolean(body.forceDemo)));
}
