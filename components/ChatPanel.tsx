"use client";

import Link from "next/link";
import { useState } from "react";
import { appendChatMessages, clearMaterialChat } from "@/lib/store";
import type { ChatMessage, Material } from "@/lib/types";

interface Props {
  material: Material;
  messages: ChatMessage[];
  customApiKey?: string;
}

const STARTER_QUESTIONS = [
  "What are the main mechanisms and key formulas explained in this lecture?",
  "Compare the trade-offs between the policies or algorithms discussed in these notes.",
  "How does BGP border gateway routing between autonomous systems work?",
];

export function ChatPanel({ material, messages, customApiKey }: Props) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function submitQuestion(rawQ: string) {
    const trimmed = rawQ.trim();
    if (!trimmed || asking) return;

    setAsking(true);
    setErrorMsg(null);
    setQuestion("");

    const userMsg: ChatMessage = {
      role: "user",
      text: trimmed,
      at: new Date().toISOString(),
    };
    appendChatMessages(material.id, [userMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          text: material.text,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          question: trimmed,
          ...(customApiKey ? { apiKey: customApiKey } : {}),
        }),
      });

      const payload = (await res.json()) as {
        answer?: string;
        inMaterial?: boolean;
        modelUsed?: string;
        error?: string;
      };

      if (!res.ok || !payload.answer) {
        setErrorMsg(payload.error || `Q&A request failed (HTTP ${res.status}).`);
        return;
      }

      const aiMsg: ChatMessage = {
        role: "ai",
        text: payload.answer,
        inMaterial: payload.inMaterial,
        modelUsed: payload.modelUsed,
        at: new Date().toISOString(),
      };
      appendChatMessages(material.id, [aiMsg]);
    } catch (err) {
      setErrorMsg((err as Error).message || "Network error while asking question.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Source-Grounded Q&amp;A Tutor
          </h2>
          <p className="text-xs text-slate-500">
            Answers strictly from &ldquo;{material.title}&rdquo;. Out-of-scope topics are
            explicitly declined instead of hallucinated.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            disabled={asking}
            onClick={() => clearMaterialChat(material.id)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Clear Conversation
          </button>
        )}
      </div>

      {/* Starter Prompt Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {STARTER_QUESTIONS.map((q, i) => (
          <button
            key={i}
            type="button"
            disabled={asking}
            onClick={() => void submitQuestion(q)}
            className={`rounded-full border px-3 py-1.5 text-left text-xs font-medium transition disabled:opacity-50 ${
              i === 2
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100"
            }`}
          >
            {i === 2 ? `🛡 Anti-hallucination test: "${q}"` : `💬 ${q}`}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <p className="font-bold">Could not get answer</p>
          <p className="mt-1">{errorMsg}</p>
          <Link
            href="/settings"
            className="mt-2 inline-flex rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Open Settings (Add API Key)
          </Link>
        </div>
      )}

      {/* Message Thread */}
      <div className="mt-5 max-h-[460px] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        {messages.length === 0 && !asking ? (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Ask anything about this lecture
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click a starter prompt above or type your own question below.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800"
                }`}
              >
                {msg.role === "ai" && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        msg.inMaterial === false
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {msg.inMaterial === false
                        ? "⚠ Not in Uploaded Material"
                        : "✓ Grounded in Lecture"}
                    </span>
                    {msg.modelUsed && (
                      <span className="text-[11px] text-slate-400">
                        {msg.modelUsed}
                      </span>
                    )}
                  </div>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
            </div>
          ))
        )}

        {asking && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500">
              Checking your uploaded lecture material...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="mt-4 flex flex-col gap-2.5 sm:flex-row"
      >
        <input
          type="text"
          value={question}
          disabled={asking}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about this lecture material..."
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {asking ? "Asking..." : "Ask Tutor"}
        </button>
      </form>
    </section>
  );
}
