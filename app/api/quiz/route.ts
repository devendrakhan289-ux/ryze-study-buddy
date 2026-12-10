import { Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai";
import type { QuizQuestion } from "@/lib/types";

export const maxDuration = 60;

const MAX_MATERIAL_CHARS = 30_000;

const GenerateQuizBodySchema = z.object({
  action: z.literal("generate").optional(),
  materialId: z.string().min(1),
  text: z.string().min(20, "Lecture material is too short to generate a quiz."),
  counts: z
    .object({
      mcq: z.number().int().min(1).max(10).default(5),
      short: z.number().int().min(1).max(5).default(2),
    })
    .optional(),
  apiKey: z.string().optional(),
});

const GradeShortBodySchema = z.object({
  action: z.literal("grade"),
  text: z.string().min(10),
  items: z
    .array(
      z.object({
        index: z.number().int().min(0),
        question: z.string().min(1),
        referenceAnswer: z.string().min(1),
        userAnswer: z.string().min(1),
      })
    )
    .min(1),
  apiKey: z.string().optional(),
});

const RawQuizOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(["mcq", "short"]),
        question: z.string().min(1),
        options: z.array(z.string().min(1)).optional(),
        answer: z.string().min(1),
        explanation: z.string().min(1),
      })
    )
    .min(1),
});

const GradeOutputSchema = z.object({
  grades: z.array(
    z.object({
      index: z.number().int(),
      correct: z.boolean(),
      feedback: z.string().min(1),
    })
  ),
});

const GeminiQuizResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ["questions"],
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["type", "question", "answer", "explanation"],
        properties: {
          type: {
            type: Type.STRING,
            description: "Either 'mcq' or 'short'",
          },
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            description: "Exactly 4 answer choices when type is 'mcq'. Omit or empty for 'short'.",
            items: { type: Type.STRING },
          },
          answer: {
            type: Type.STRING,
            description:
              "For 'mcq', MUST match the exact text of the single correct option in 'options'. For 'short', a concise 1-2 sentence model answer.",
          },
          explanation: {
            type: Type.STRING,
            description: "Clear explanation referencing why the answer is correct based on the lecture text.",
          },
        },
      },
    },
  },
};

const GeminiGradeResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ["grades"],
  properties: {
    grades: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["index", "correct", "feedback"],
        properties: {
          index: { type: Type.INTEGER },
          correct: { type: Type.BOOLEAN },
          feedback: { type: Type.STRING },
        },
      },
    },
  },
};

function normalizeMcqAnswer(options: string[], rawAnswer: string): string {
  const trimmed = rawAnswer.trim();
  const exact = options.find((opt) => opt.trim() === trimmed);
  if (exact) return exact;

  const caseInsensitive = options.find(
    (opt) => opt.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (caseInsensitive) return caseInsensitive;

  // Handle letter-only answer like "A", "B", "C", "D" or "B)" / "B."
  const letterMatch = trimmed.match(/^([A-Da-d])(?:[.)\]:\s]|$)/);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) {
      // Only use letter mapping if trimmed is short or starts with "A. " matching option content
      const rest = trimmed.replace(/^[A-Da-d][.)\]:\s]+/, "").trim().toLowerCase();
      if (!rest) return options[idx];
      const byRest = options.find((opt) =>
        opt.replace(/^[A-Da-d][.)\]:\s]+/, "").trim().toLowerCase() === rest
      );
      if (byRest) return byRest;
      return options[idx];
    }
  }

  const containsMatch = options.find(
    (opt) =>
      opt.toLowerCase().includes(trimmed.toLowerCase()) ||
      trimmed.toLowerCase().includes(opt.toLowerCase())
  );
  return containsMatch ?? options[0];
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const isGradeAction =
    typeof rawBody === "object" &&
    rawBody !== null &&
    "action" in rawBody &&
    (rawBody as { action?: unknown }).action === "grade";

  if (isGradeAction) {
    const parsedGrade = GradeShortBodySchema.safeParse(rawBody);
    if (!parsedGrade.success) {
      return NextResponse.json(
        { error: parsedGrade.error.issues[0]?.message ?? "Invalid grading request." },
        { status: 400 }
      );
    }

    const { text, items, apiKey } = parsedGrade.data;
    const boundedText = text.slice(0, MAX_MATERIAL_CHARS);

    const gradeResult = await generateJSON({
      tier: "fast",
      systemInstruction: `You are a fair, accurate university teaching assistant grading short-answer quiz responses strictly against the provided course material and reference answer.
Mark "correct": true if the student captures the core concept accurately (even if paraphrased in their own words). Mark "correct": false if the answer is incorrect, vague, or misses the key mechanism.
Keep "feedback" to 1-2 helpful sentences explaining what was right or what key detail was missed. Return JSON { "grades": [{ "index": number, "correct": boolean, "feedback": string }] }.`,
      prompt: `Course Material:\n${boundedText}\n\nShort-Answer Submissions to Grade:\n${JSON.stringify(items, null, 2)}`,
      zodSchema: GradeOutputSchema,
      responseSchema: GeminiGradeResponseSchema,
      maxOutputTokens: 8192,
      bodyApiKey: apiKey,
    });

    if (!gradeResult.ok) {
      return NextResponse.json({ error: gradeResult.error }, { status: gradeResult.status });
    }

    return NextResponse.json({
      grades: gradeResult.data.grades,
      modelUsed: gradeResult.modelUsed,
    });
  }

  const parsed = GenerateQuizBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid quiz request." },
      { status: 400 }
    );
  }

  const { text, counts, apiKey } = parsed.data;
  const mcqCount = counts?.mcq ?? 5;
  const shortCount = counts?.short ?? 2;
  const boundedText = text.slice(0, MAX_MATERIAL_CHARS);

  const systemInstruction = `You are a university exam writer creating a grounded practice quiz strictly from the provided lecture material.
RULES:
1. Generate EXACTLY ${mcqCount} multiple-choice questions ("type": "mcq") followed by EXACTLY ${shortCount} short-answer questions ("type": "short").
2. Every question, option, answer, and explanation MUST come strictly from facts and concepts in the provided material. Never ask about topics outside the text.
3. For each "mcq":
   - Provide an "options" array of EXACTLY 4 clear, plausible choices (do not prefix with A/B/C/D letters).
   - Set "answer" to the EXACT character-for-character text of the single correct string from "options".
4. For each "short":
   - Omit "options" (or leave empty).
   - Set "answer" to a concise 1-2 sentence model answer stating the core required points.
5. Set "explanation" on every question to 1-2 clear sentences explaining why the answer is correct based on the lecture notes.
6. Return JSON matching { "questions": [...] }.`;

  const result = await generateJSON({
    tier: "fast",
    systemInstruction,
    prompt: `Generate ${mcqCount} MCQs and ${shortCount} short-answer questions strictly from this lecture material:\n\n--- COURSE MATERIAL START ---\n${boundedText}\n--- COURSE MATERIAL END ---`,
    zodSchema: RawQuizOutputSchema,
    responseSchema: GeminiQuizResponseSchema,
    maxOutputTokens: 8192,
    bodyApiKey: apiKey,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const normalizedQuestions: QuizQuestion[] = result.data.questions.map((q) => {
    if (q.type === "mcq") {
      const opts =
        Array.isArray(q.options) && q.options.length >= 2
          ? q.options.slice(0, 4)
          : [q.answer, "None of the above"];
      return {
        type: "mcq",
        question: q.question.trim(),
        options: opts,
        answer: normalizeMcqAnswer(opts, q.answer),
        explanation: q.explanation.trim(),
      };
    }
    return {
      type: "short",
      question: q.question.trim(),
      answer: q.answer.trim(),
      explanation: q.explanation.trim(),
    };
  });

  return NextResponse.json({
    questions: normalizedQuestions,
    modelUsed: result.modelUsed,
  });
}
