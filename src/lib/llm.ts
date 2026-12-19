import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

export function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined;
}

export function liveAvailable(): boolean {
  return Boolean(getApiKey());
}

export function modelName(): string {
  return process.env.GEMINI_MODEL || "gemini-3.8-flash";
}

export class RateLimitError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stripFences(s: string): string {
  return s.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

function jsonSchemaFor(schema: z.ZodType): unknown {
  const js = z.toJSONSchema(schema) as Record<string, unknown>;
  delete js.$schema;
  return js;
}

/**
 * Ask Gemini for JSON that matches a Zod schema.
 * Retries on rate limits / transient errors, and retries once without the response schema
 * if the API rejects it (the prompt still describes the shape and Zod validates the result).
 */
export async function generateJSON<T>(
  schema: z.ZodType<T>,
  system: string,
  prompt: string
): Promise<T> {
  const key = getApiKey();
  if (!key) throw new Error("No GEMINI_API_KEY configured");
  const ai = new GoogleGenAI({ apiKey: key });
  const shape = JSON.stringify(jsonSchemaFor(schema));

  let useSchema = true;
  let useLowThinking = true;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: modelName(),
        contents: useSchema
          ? prompt
          : `${prompt}\n\nReturn ONLY valid JSON matching this JSON Schema:\n${shape}`,
        config: {
          systemInstruction: system,
          temperature: 0.2,
          responseMimeType: "application/json",
          ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          ...(useSchema ? { responseJsonSchema: jsonSchemaFor(schema) } : {}),
        },
      });
      const text = res.text ?? "";
      return schema.parse(JSON.parse(stripFences(text)));
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) throw new RateLimitError(msg);
      if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED|\b401\b|\b403\b/i.test(msg)) break;
      if (/thinking/i.test(msg) && useLowThinking) {
        useLowThinking = false;
        continue;
      }
      if (/schema|INVALID_ARGUMENT|responseJsonSchema/i.test(msg) && useSchema) {
        useSchema = false;
        continue;
      }
      const retryable = /503|500|UNAVAILABLE|timeout|fetch failed/i.test(msg);
      const parseProblem = err instanceof z.ZodError || err instanceof SyntaxError;
      if (!retryable && !parseProblem) break;
      await sleep(800 * 2 ** attempt + Math.random() * 400);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("LLM call failed");
}
