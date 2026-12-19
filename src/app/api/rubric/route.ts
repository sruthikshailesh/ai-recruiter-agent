import { buildRubric } from "@/lib/engine";

export async function POST(req: Request) {
  const { jd, forceDemo } = await req.json();
  if (typeof jd !== "string" || jd.trim().length < 20)
    return Response.json({ error: "Paste a job description first." }, { status: 400 });
  return Response.json(await buildRubric(jd.slice(0, 20000), Boolean(forceDemo)));
}
