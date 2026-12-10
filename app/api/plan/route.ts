import { Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai";

export const maxDuration = 60;

const PlanRequestSchema = z.object({
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Exam date must be YYYY-MM-DD."),
  todayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  materialTitles: z
    .array(z.string().min(1))
    .min(1, "Select or enter at least one course material/topic."),
  hoursPerDay: z.number().min(0.5).max(12).default(2),
  apiKey: z.string().optional(),
});

const PlanOutputSchema = z.object({
  days: z
    .array(
      z.object({
        date: z.string().min(1),
        tasks: z.array(z.string().min(1)).min(1),
      })
    )
    .min(1),
});

const GeminiPlanResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ["days"],
  properties: {
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["date", "tasks"],
        properties: {
          date: {
            type: Type.STRING,
            description: "YYYY-MM-DD date string matching the requested schedule dates.",
          },
          tasks: {
            type: Type.ARRAY,
            description:
              "2 to 4 concrete, time-boxed daily study tasks explicitly referencing the student's course material titles.",
            items: { type: Type.STRING },
          },
        },
      },
    },
  },
};

function parseUtcDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildScheduleDates(startYmd: string, examYmd: string): string[] {
  const start = parseUtcDate(startYmd);
  const end = parseUtcDate(examYmd);
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);

  if (diffDays < 0) {
    return [];
  }
  if (diffDays === 0) {
    return [examYmd];
  }

  // Up to 14 days: generate every single calendar day up to examDate
  if (diffDays <= 13) {
    const dates: string[] = [];
    for (let i = 0; i <= diffDays; i++) {
      dates.push(formatUtcDate(new Date(start.getTime() + i * 86_400_000)));
    }
    return dates;
  }

  // For longer horizons (> 14 days), sample 12 evenly spaced study milestone dates ending on examDate
  const slots = 12;
  const chosen = new Set<string>();
  for (let i = 0; i < slots; i++) {
    const offset = Math.round((i * diffDays) / (slots - 1));
    chosen.add(formatUtcDate(new Date(start.getTime() + offset * 86_400_000)));
  }
  chosen.add(examYmd);
  return Array.from(chosen).sort();
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = PlanRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid study plan parameters." },
      { status: 400 }
    );
  }

  const { examDate, materialTitles, hoursPerDay, apiKey } = parsed.data;
  const todayYmd = parsed.data.todayDate ?? new Date().toISOString().slice(0, 10);
  const scheduleDates = buildScheduleDates(todayYmd, examDate);

  if (scheduleDates.length === 0) {
    return NextResponse.json(
      { error: "Exam date cannot be in the past. Please choose today or a future date." },
      { status: 400 }
    );
  }

  const systemInstruction = `You are an academic coach specializing in spaced repetition and student wellbeing (anti-burnout exam preparation).
RULES:
1. Create a day-by-day study schedule covering EVERY exact date in the provided target date list, in chronological order, running up to the exam date (${examDate}).
2. Respect the student's daily study budget (${hoursPerDay} hours/day) — include realistic time estimates per task (e.g., "[45m] Review summary & key terms for ...") and short rest/consolidation buffers to prevent cramming fatigue.
3. Explicitly map tasks to the student's actual course materials listed below (mention the specific material titles in the tasks!).
4. On the final date (${examDate}), keep tasks light (quick active-recall formula/key-term check + rest/confidence readiness).
5. Return strictly valid JSON: { "days": [{ "date": "YYYY-MM-DD", "tasks": ["..."] }] }.`;

  const prompt = `Student's Course Materials to Cover:
${materialTitles.map((t, i) => `${i + 1}. ${t}`).join("\n")}

Daily Study Time Budget: ${hoursPerDay} hours/day
Exam Date: ${examDate}
Exact Dates to Plan (${scheduleDates.length} dates):
${scheduleDates.join(", ")}`;

  const result = await generateJSON({
    tier: "fast",
    systemInstruction,
    prompt,
    zodSchema: PlanOutputSchema,
    responseSchema: GeminiPlanResponseSchema,
    maxOutputTokens: 8192,
    bodyApiKey: apiKey,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const days = result.data.days.map((d, idx) => ({
    date: scheduleDates[idx] ?? d.date,
    tasks: d.tasks,
    done: false,
  }));

  return NextResponse.json({
    days,
    modelUsed: result.modelUsed,
  });
}
