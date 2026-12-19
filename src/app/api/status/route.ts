import { connection } from "next/server";
import { liveAvailable, modelName } from "@/lib/llm";

export async function GET() {
  // Read env at request time, not build time.
  await connection();
  return Response.json({ live: liveAvailable(), model: liveAvailable() ? modelName() : null });
}
