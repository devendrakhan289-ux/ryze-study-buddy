import { Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai";

export const maxDuration = 60;

const MAX_MATERIAL_CHARS = 30_000;

const ChatRequestSchema = z.object({
  materialId: z.string().min(1),
  text: z.string().min(15, "Course material text is required for grounded Q&A."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "ai"]),
        text: z.string(),
      })
    )
    .max(20)
    .default([]),
  question: z.string().min(2, "Please enter a question."),
  apiKey: z.string().optional(),
});

const ChatOutputSchema = z.object({
  answer: z.string().min(1),
  inMaterial: z.boolean(),
});

const GeminiChatResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ["answer", "inMaterial"],
  properties: {
    answer: {
      type: Type.STRING,
      description:
        "Clear answer grounded strictly in the provided lecture text, OR an explicit refusal stating the topic is not covered in the uploaded material.",
    },
    inMaterial: {
      type: Type.BOOLEAN,
      description:
        "true if the question can be answered from the provided course material; false if the material does not cover it.",
    },
  },
};

const SYSTEM_INSTRUCTION = `You are a strictly source-grounded university tutor.
CRITICAL ANTI-HALLUCINATION RULES:
1. Answer ONLY from the provided COURSE MATERIAL below. Do NOT use outside world knowledge, external textbook facts, or assumptions not present in the text.
2. Reference the relevant section, concept, or formula from the provided material when answering so the student can verify it.
3. If the student's question asks about ANYTHING not covered in the provided COURSE MATERIAL (even if you know the answer from general training knowledge), you MUST set "inMaterial" to false and state clearly:
   "This topic is not covered in your uploaded material. Please ask about concepts included in this lecture or upload notes covering that topic."
4. Return strictly valid JSON: { "answer": string, "inMaterial": boolean }.`;

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid Q&A request." },
      { status: 400 }
    );
  }

  const { text, history, question, apiKey } = parsed.data;
  const boundedText = text.slice(0, MAX_MATERIAL_CHARS);

  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${m.text}`)
    .join("\n");

  const prompt = `--- COURSE MATERIAL START ---
${boundedText}
--- COURSE MATERIAL END ---

${recentHistory ? `--- RECENT CONVERSATION ---\n${recentHistory}\n\n` : ""}Student Question: ${question}

Respond with JSON { "answer": string, "inMaterial": boolean } following the strict grounding rules.`;

  const result = await generateJSON({
    tier: "fast",
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    zodSchema: ChatOutputSchema,
    responseSchema: GeminiChatResponseSchema,
    maxOutputTokens: 8192,
    bodyApiKey: apiKey,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    answer: result.data.answer,
    grounded: true,
    inMaterial: result.data.inMaterial,
    modelUsed: result.modelUsed,
  });
}
