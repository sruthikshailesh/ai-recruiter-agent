import { RubricSchema } from "@/lib/schemas";
import { draftEmail } from "@/lib/engine";

export async function POST(req: Request) {
  const body = await req.json();
  const rubric = RubricSchema.safeParse(body.rubric);
  if (!rubric.success || !body.candidate || !["invite", "clarify", "reject"].includes(body.kind))
    return Response.json({ error: "Invalid request." }, { status: 400 });
  return Response.json(
    await draftEmail(body.kind, body.candidate, rubric.data, String(body.sender || "The hiring team"), Boolean(body.forceDemo))
  );
}
