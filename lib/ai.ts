import { ApiError, GoogleGenAI, type Schema } from "@google/genai";
import type { ZodType } from "zod";

/**
 * SINGLE MODEL ROUTING TABLE (per KICKOFF-2026-12-10.md & MODELS.md)
 * Change PRIMARY_GEMINI_MODEL in one line if ever needed.
 * Note: gemini-2.5-flash, deepseek-chat, and deepseek-reasoner are retired/404 — NEVER add them here.
 */
export const PRIMARY_GEMINI_MODEL = "gemini-4-hydrogen";

export type CallTier = "fast" | "hard";
export type ProviderName = "gemini" | "deepseek";

export interface RouteCandidate {
  provider: ProviderName;
  model: string;
}

export const MODEL_ROUTES: Record<CallTier, readonly RouteCandidate[]> = {
  // Fast structured calls: Summary, Quiz JSON, Study Plan, Grounded Q&A
  fast: [
    { provider: "gemini", model: PRIMARY_GEMINI_MODEL },
    { provider: "deepseek", model: "deepseek-flash" },
    { provider: "gemini", model: "gemini-3.5-flash" },
    { provider: "gemini", model: "gemini-3.5-flash-lite" },
  ],
  // Hard reasoning/review calls: Quiz quality review, answer cross-check
  hard: [
    { provider: "gemini", model: "gemini-4-carbon" },
    { provider: "deepseek", model: "deepseek-v4-pro" },
  ],
};

export interface AiSuccess<T> {
  ok: true;
  data: T;
  modelUsed: string;
}

export interface AiFailure {
  ok: false;
  status: number;
  error: string;
}

export type AiResult<T> = AiSuccess<T> | AiFailure;

export function resolveKeys(bodyApiKey?: string): {
  geminiKey: string | null;
  deepseekKey: string | null;
} {
  const envGemini = process.env.GEMINI_API_KEY?.trim() || null;
  const envDeepSeek = process.env.DEEPSEEK_API_KEY?.trim() || null;
  const customGemini = bodyApiKey?.trim() || null;

  return {
    geminiKey: envGemini ?? customGemini,
    deepseekKey: envDeepSeek,
  };
}

class ProviderHttpError extends Error {
  status: number;
  provider: ProviderName;
  model: string;

  constructor(provider: ProviderName, model: string, status: number, message: string) {
    super(message);
    this.provider = provider;
    this.model = model;
    this.status = status;
  }
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  maxOutputTokens: number;
  jsonMode: boolean;
  responseSchema?: Schema;
}): Promise<string> {
  // Thinking tokens count against maxOutputTokens — use >= 8192 ceiling so JSON never truncates mid-object
  const safeMaxTokens = Math.max(params.maxOutputTokens, 8192);
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  try {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        maxOutputTokens: safeMaxTokens,
        temperature: 0.2,
        ...(params.jsonMode
          ? {
              responseMimeType: "application/json",
              ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
            }
          : {}),
      },
    });

    const text = response.text?.trim() ?? "";
    if (!text) {
      throw new ProviderHttpError("gemini", params.model, 502, "Empty response text from Gemini");
    }
    return text;
  } catch (err) {
    if (err instanceof ProviderHttpError) throw err;
    if (err instanceof ApiError) {
      throw new ProviderHttpError("gemini", params.model, err.status || 500, "Gemini API call failed");
    }
    const maybeStatus =
      typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
        ? err.status
        : 500;
    throw new ProviderHttpError("gemini", params.model, maybeStatus, "Gemini request error");
  }
}

async function callDeepSeek(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  maxOutputTokens: number;
  jsonMode: boolean;
}): Promise<string> {
  // DeepSeek reasoning tokens also count toward max_tokens — use >= 6144 ceiling
  const safeMaxTokens = Math.max(params.maxOutputTokens, 6144);

  const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.2,
      max_tokens: safeMaxTokens,
      ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: params.systemInstruction },
        { role: "user", content: params.prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new ProviderHttpError("deepseek", params.model, res.status, "DeepSeek API call failed");
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) {
    throw new ProviderHttpError("deepseek", params.model, 502, "Empty response text from DeepSeek");
  }
  return text;
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function generateText(options: {
  tier?: CallTier;
  systemInstruction: string;
  prompt: string;
  maxOutputTokens?: number;
  bodyApiKey?: string;
}): Promise<AiResult<string>> {
  const { geminiKey, deepseekKey } = resolveKeys(options.bodyApiKey);

  if (!geminiKey && !deepseekKey) {
    return {
      ok: false,
      status: 503,
      error:
        "No AI API key configured. Add GEMINI_API_KEY in .env.local (for local dev) or paste your own Gemini API key in Settings.",
    };
  }

  const candidates = MODEL_ROUTES[options.tier ?? "fast"].filter((c) =>
    c.provider === "gemini" ? Boolean(geminiKey) : Boolean(deepseekKey)
  );

  let saw429 = false;
  let saw404 = false;

  for (const candidate of candidates) {
    try {
      const requestedMax = options.maxOutputTokens ?? 4096;
      const text =
        candidate.provider === "gemini"
          ? await callGemini({
              apiKey: geminiKey!,
              model: candidate.model,
              systemInstruction: options.systemInstruction,
              prompt: options.prompt,
              maxOutputTokens: requestedMax,
              jsonMode: false,
            })
          : await callDeepSeek({
              apiKey: deepseekKey!,
              model: candidate.model,
              systemInstruction: options.systemInstruction,
              prompt: options.prompt,
              maxOutputTokens: requestedMax,
              jsonMode: false,
            });

      return {
        ok: true,
        data: text,
        modelUsed: `${candidate.provider}:${candidate.model}`,
      };
    } catch (err) {
      const status = err instanceof ProviderHttpError ? err.status : 500;
      if (status === 401 || status === 403) {
        return {
          ok: false,
          status,
          error:
            "API key missing or rejected (401/403). Please verify your API key in .env.local or Settings.",
        };
      }
      if (status === 429) saw429 = true;
      if (status === 404) saw404 = true;
      continue;
    }
  }

  if (saw429) {
    return {
      ok: false,
      status: 429,
      error: "Quota hit (429) — wait a minute, or add your own Gemini API key in Settings.",
    };
  }
  if (saw404) {
    return {
      ok: false,
      status: 404,
      error: "Configured AI models are currently unavailable (404). Please check model configuration.",
    };
  }
  return {
    ok: false,
    status: 502,
    error: "AI service temporarily unavailable. Please retry in a moment.",
  };
}

export async function generateJSON<T>(options: {
  tier?: CallTier;
  systemInstruction: string;
  prompt: string;
  zodSchema: ZodType<T>;
  responseSchema?: Schema;
  maxOutputTokens?: number;
  bodyApiKey?: string;
}): Promise<AiResult<T>> {
  const { geminiKey, deepseekKey } = resolveKeys(options.bodyApiKey);

  if (!geminiKey && !deepseekKey) {
    return {
      ok: false,
      status: 503,
      error:
        "No AI API key configured. Add GEMINI_API_KEY in .env.local (for local dev) or paste your own Gemini API key in Settings.",
    };
  }

  const candidates = MODEL_ROUTES[options.tier ?? "fast"].filter((c) =>
    c.provider === "gemini" ? Boolean(geminiKey) : Boolean(deepseekKey)
  );

  let saw429 = false;
  let saw404 = false;
  let sawParseFailure = false;

  for (const candidate of candidates) {
    try {
      const requestedMax = options.maxOutputTokens ?? 8192;
      const rawText =
        candidate.provider === "gemini"
          ? await callGemini({
              apiKey: geminiKey!,
              model: candidate.model,
              systemInstruction: options.systemInstruction,
              prompt: options.prompt,
              maxOutputTokens: requestedMax,
              jsonMode: true,
              responseSchema: options.responseSchema,
            })
          : await callDeepSeek({
              apiKey: deepseekKey!,
              model: candidate.model,
              systemInstruction: options.systemInstruction,
              prompt: options.prompt,
              maxOutputTokens: requestedMax,
              jsonMode: true,
            });

      const cleaned = extractJsonString(rawText);
      const parsedJson: unknown = JSON.parse(cleaned);
      const validated = options.zodSchema.safeParse(parsedJson);
      if (!validated.success) {
        sawParseFailure = true;
        // Fall through to next provider/model in routing table if JSON doesn't match schema
        continue;
      }

      return {
        ok: true,
        data: validated.data,
        modelUsed: `${candidate.provider}:${candidate.model}`,
      };
    } catch (err) {
      if (err instanceof SyntaxError) {
        sawParseFailure = true;
        continue;
      }
      const status = err instanceof ProviderHttpError ? err.status : 500;
      if (status === 401 || status === 403) {
        return {
          ok: false,
          status,
          error:
            "API key missing or rejected (401/403). Please verify your API key in .env.local or Settings.",
        };
      }
      if (status === 429) saw429 = true;
      if (status === 404) saw404 = true;
      continue;
    }
  }

  if (saw429) {
    return {
      ok: false,
      status: 429,
      error: "Quota hit (429) — wait a minute, or add your own Gemini API key in Settings.",
    };
  }
  if (saw404 && !sawParseFailure) {
    return {
      ok: false,
      status: 404,
      error: "Configured AI models are currently unavailable (404). Please check model configuration.",
    };
  }
  return {
    ok: false,
    status: 502,
    error: sawParseFailure
      ? "AI returned an incomplete JSON payload across models. Please click Retry."
      : "AI service temporarily unavailable. Please retry in a moment.",
  };
}
