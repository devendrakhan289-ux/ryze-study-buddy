"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { QuizPanel } from "@/components/QuizPanel";
import { STORE_EVENT, loadStore, saveMaterialSummary } from "@/lib/store";
import type {
  ChatMessage,
  Material,
  MaterialSummary,
  QuizRecord,
} from "@/lib/types";

type ActiveTab = "summary" | "quiz" | "ask";

function MaterialWorkspaceContent() {
  const params = useParams<{ id: string }>();
  const materialId = typeof params?.id === "string" ? params.id : "";

  const [mounted, setMounted] = useState(false);
  const [material, setMaterial] = useState<Material | null>(null);
  const [summary, setSummary] = useState<MaterialSummary | null>(null);
  const [quiz, setQuiz] = useState<QuizRecord | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [customApiKey, setCustomApiKey] = useState<string | undefined>(undefined);

  const [activeTab, setActiveTab] = useState<ActiveTab>("summary");
  const [showSourceText, setShowSourceText] = useState(false);

  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const store = loadStore();
      const found = store.materials.find((m) => m.id === materialId) ?? null;
      setMaterial(found);
      setSummary(materialId ? (store.summaries[materialId] ?? null) : null);
      setQuiz(
        materialId
          ? (store.quizzes.find((q) => q.materialId === materialId) ?? null)
          : null
      );
      setChatMessages(materialId ? (store.chats[materialId] ?? []) : []);
      setCustomApiKey(store.settings.apiKey);
      setMounted(true);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    return () => window.removeEventListener(STORE_EVENT, sync);
  }, [materialId]);

  async function handleGenerateSummary() {
    if (!material || loadingSummary) return;
    setLoadingSummary(true);
    setSummaryError(null);

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          text: material.text,
          ...(customApiKey ? { apiKey: customApiKey } : {}),
        }),
      });

      const payload = (await res.json()) as {
        bullets?: string[];
        keyTerms?: string[];
        modelUsed?: string;
        error?: string;
      };

      if (!res.ok || !payload.bullets || !payload.keyTerms) {
        setSummaryError(
          payload.error || `Summary generation failed (HTTP ${res.status}).`
        );
        return;
      }

      const nextSummary: MaterialSummary = {
        bullets: payload.bullets,
        keyTerms: payload.keyTerms,
        modelUsed: payload.modelUsed,
      };
      saveMaterialSummary(material.id, nextSummary);
      setSummary(nextSummary);
    } catch (err) {
      setSummaryError(
        (err as Error).message || "Network error while requesting summary."
      );
    } finally {
      setLoadingSummary(false);
    }
  }

  if (!mounted) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Loading study workspace...
      </div>
    );
  }

  if (!material) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">Material Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          This lecture item does not exist in your browser&apos;s local storage.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          ← Back to Course Materials
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <Link
              href="/"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              ← All Course Materials
            </Link>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-bold uppercase text-indigo-700">
                {material.source}
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {material.title}
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {material.text.length.toLocaleString()} characters · Grounded context ready
              {material.truncatedNote ? ` · ${material.truncatedNote}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSourceText((v) => !v)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {showSourceText ? "Hide Lecture Text" : "View Lecture Text"}
            </button>
            <Link
              href="/plan"
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              Build Exam Study Plan →
            </Link>
          </div>
        </div>

        {showSourceText && (
          <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
            {material.text}
          </pre>
        )}

        {/* Study Feature Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("summary")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "summary"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            1. Chapter Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("quiz")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "quiz"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            2. Practice Quiz{quiz ? ` (${quiz.questions.length})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ask")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "ask"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            3. Grounded Q&amp;A{chatMessages.length > 0 ? ` (${chatMessages.length})` : ""}
          </button>
        </div>
      </div>

      {/* Tab 1: Summary */}
      {activeTab === "summary" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Grounded Chapter Summary
              </h2>
              <p className="text-xs text-slate-500">
                Strictly extracted from your uploaded material without external hallucinations.
                {summary?.modelUsed ? ` (Model: ${summary.modelUsed})` : ""}
              </p>
            </div>

            <button
              type="button"
              disabled={loadingSummary}
              onClick={() => void handleGenerateSummary()}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingSummary
                ? "Generating Grounded Summary..."
                : summary
                  ? "Regenerate Summary"
                  : "✨ Generate Chapter Summary"}
            </button>
          </div>

          {summaryError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
            >
              <p className="font-bold">Could not generate summary</p>
              <p className="mt-1">{summaryError}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Link
                  href="/settings"
                  className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Open Settings (Add API Key)
                </Link>
                <button
                  type="button"
                  onClick={() => void handleGenerateSummary()}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {!summary && !loadingSummary && !summaryError && (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Ready to summarize &ldquo;{material.title}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click &ldquo;Generate Chapter Summary&rdquo; above to extract core takeaways and key
                terminology strictly from this lecture.
              </p>
            </div>
          )}

          {loadingSummary && (
            <div className="mt-6 space-y-3">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
            </div>
          )}

          {summary && !loadingSummary && (
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Key Takeaways ({summary.bullets.length})
                </h3>
                <ul className="space-y-2.5">
                  {summary.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-800"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 lg:col-span-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Grounded Key Terms ({summary.keyTerms.length})
                </h3>
                <ul className="space-y-2">
                  {summary.keyTerms.map((term, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs leading-relaxed text-slate-800"
                    >
                      {term}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Practice Quiz */}
      {activeTab === "quiz" && (
        <QuizPanel
          material={material}
          quiz={quiz}
          customApiKey={customApiKey}
        />
      )}

      {/* Tab 3: Grounded Q&A */}
      {activeTab === "ask" && (
        <ChatPanel
          material={material}
          messages={chatMessages}
          customApiKey={customApiKey}
        />
      )}
    </div>
  );
}

export default function MaterialPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading study workspace...
        </div>
      }
    >
      <MaterialWorkspaceContent />
    </Suspense>
  );
}
