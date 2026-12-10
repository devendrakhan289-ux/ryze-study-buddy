import { Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai";

export const maxDuration = 60;

const MAX_MATERIAL_CHARS = 30_000;

const RequestBodySchema = z.object({
  materialId: z.string().min(1),
  text: z.string().min(15, "Lecture material is too short to summarize."),
  apiKey: z.string().optional(),
});

const SummaryOutputSchema = z.object({
  bullets: z.array(z.string().min(1)).min(1),
  keyTerms: z.array(z.string().min(1)).min(1),
});

const GeminiSummaryResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ["bullets", "keyTerms"],
  properties: {
    bullets: {
      type: Type.ARRAY,
      description: "5 to 8 concise, high-yield study takeaway bullet points strictly grounded in the text.",
      items: { type: Type.STRING },
    },
    keyTerms: {
      type: Type.ARRAY,
      description:
        "5 to 10 key terms from the material formatted as 'Term — Brief definition based strictly on the text'.",
      items: { type: Type.STRING },
    },
  },
};

const SYSTEM_INSTRUCTION = `You are a university study assistant helping students review course materials.
STRICT GROUNDING RULES:
1. Summarize ONLY facts, formulas, concepts, and terminology explicitly present in the provided lecture material.
2. Do NOT invent, extrapolate, or add external terms or definitions that do not appear in the provided text.
3. Keep the output language in clear academic English (if the source contains bilingual or non-English terms, preserve key original terms in parentheses where helpful).
4. Return strictly valid JSON with two string arrays:
   - "bullets": 5 to 8 clear, actionable chapter takeaway points.
   - "keyTerms": 5 to 10 entries formatted as "Term — concise definition from the text".`;

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = RequestBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid request parameters.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { text, apiKey } = parsed.data;
  const boundedText = text.slice(0, MAX_MATERIAL_CHARS);

  const result = await generateJSON({
    tier: "fast",
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: `Produce a grounded study summary (bullets and keyTerms) strictly from the following course material:\n\n--- COURSE MATERIAL START ---\n${boundedText}\n--- COURSE MATERIAL END ---`,
    zodSchema: SummaryOutputSchema,
    responseSchema: GeminiSummaryResponseSchema,
    maxOutputTokens: 8192,
    bodyApiKey: apiKey,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    bullets: result.data.bullets,
    keyTerms: result.data.keyTerms,
    modelUsed: result.modelUsed,
  });
}
