"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { extractPdfText } from "@/lib/pdf";
import { SAMPLE_LECTURE } from "@/lib/sample";
import {
  STORE_EVENT,
  addMaterial,
  deleteMaterial,
  loadStore,
} from "@/lib/store";
import type { Material, StudyStoreData } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [store, setStore] = useState<StudyStoreData | null>(null);
  const [activeInputTab, setActiveInputTab] = useState<"pdf" | "paste">("pdf");

  // PDF upload states
  const [pdfExtracting, setPdfExtracting] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);

  // Paste lecture states
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");

  // Shared error / feedback banner
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setStore(loadStore());
    refresh();
    window.addEventListener(STORE_EVENT, refresh);
    return () => window.removeEventListener(STORE_EVENT, refresh);
  }, []);

  async function handlePdfSelected(file: File | undefined) {
    if (!file) return;
    setErrorMsg(null);
    setPdfExtracting(true);
    setPdfStatus(`Extracting text from "${file.name}"...`);

    try {
      const extracted = await extractPdfText(file);
      const cleanTitle = file.name.replace(/\.pdf$/i, "").trim() || "Uploaded PDF Lecture";
      const created = addMaterial({
        title: cleanTitle,
        source: "pdf",
        text: extracted.text,
        truncatedNote: extracted.truncatedNote,
      });
      setPdfStatus(
        `Saved "${created.title}" (${extracted.extractedPages}/${extracted.totalPages} pages, ${extracted.text.length.toLocaleString()} chars).`
      );
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setErrorMsg((err as Error).message || "Failed to extract text from PDF.");
      setPdfStatus(null);
    } finally {
      setPdfExtracting(false);
    }
  }

  function handleSavePasted(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedText = pasteText.trim();
    if (trimmedText.length < 20) {
      setErrorMsg("Please paste at least 20 characters of lecture notes.");
      return;
    }

    const fallbackTitle =
      trimmedText.split("\n")[0]?.slice(0, 60).trim() || "Pasted Lecture Notes";
    addMaterial({
      title: pasteTitle.trim() || fallbackTitle,
      source: "paste",
      text: trimmedText,
    });
    setPasteTitle("");
    setPasteText("");
  }

  function handleLoadSample() {
    setErrorMsg(null);
    const current = loadStore();
    const existing = current.materials.find((m) => m.source === "sample");
    if (existing) {
      router.push(`/material/${existing.id}`);
      return;
    }
    const created = addMaterial({
      title: SAMPLE_LECTURE.title,
      source: "sample",
      text: SAMPLE_LECTURE.text,
    });
    router.push(`/material/${created.id}`);
  }

  const materials: Material[] = store?.materials ?? [];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              AI in Education · Zero-Hallucination Grounding
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Turn Course Lectures into Grounded Study Guides
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Upload a PDF lecture slide deck or paste class notes. Everything extracts locally in
              your browser and saves in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">localStorage</code>{" "}
              for instant chapter takeaways, practice quizzes, and source-grounded Q&A.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 sm:w-auto"
            >
              ⚡ Try Built-in Sample Lecture
            </button>
          </div>
        </div>
      </section>

      {/* Add Course Material Panel */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Add Course Material</h2>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setActiveInputTab("pdf");
                  setErrorMsg(null);
                }}
                className={`rounded-lg px-3 py-1.5 transition ${
                  activeInputTab === "pdf"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Upload PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveInputTab("paste");
                  setErrorMsg(null);
                }}
                className={`rounded-lg px-3 py-1.5 transition ${
                  activeInputTab === "paste"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Paste Notes
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800"
            >
              {errorMsg}
            </div>
          )}

          {activeInputTab === "pdf" ? (
            <div className="mt-4 space-y-4">
              <label
                htmlFor="pdf-upload-input"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
                  PDF
                </span>
                <span className="mt-3 text-sm font-semibold text-slate-800">
                  {pdfExtracting ? "Extracting PDF Text..." : "Click to select a Lecture PDF"}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Client-side extraction (up to 30 pages / 60k chars · English & CJK supported)
                </span>
                <input
                  ref={fileInputRef}
                  id="pdf-upload-input"
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={pdfExtracting}
                  onChange={(e) => void handlePdfSelected(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>

              {pdfStatus && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {pdfStatus}
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSavePasted} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="paste-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Chapter / Lecture Title
                </label>
                <input
                  id="paste-title"
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., BIO 204 — Cellular Respiration & ATP Synthesis"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="paste-body"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Lecture Notes Text
                </label>
                <textarea
                  id="paste-body"
                  rows={8}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste your lecture handout, syllabus section, or textbook excerpt here..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
              >
                Save to Study Materials
              </button>
            </form>
          )}
        </div>

        {/* Saved Materials List */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Your Study Materials ({materials.length})
            </h2>
            <span className="text-xs text-slate-500">Stored in browser localStorage</span>
          </div>

          {materials.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-12 text-center">
              <p className="text-sm font-semibold text-slate-700">No course materials added yet</p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Upload a PDF handout, paste lecture notes on the left, or load the built-in sample
                lecture above to start studying.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {materials.map((mat) => {
                const hasSummary = Boolean(store?.summaries[mat.id]);
                const isPreviewOpen = expandedPreviewId === mat.id;
                const badgeStyles =
                  mat.source === "pdf"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : mat.source === "sample"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-amber-50 text-amber-700 border-amber-200";

                return (
                  <li
                    key={mat.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase ${badgeStyles}`}
                          >
                            {mat.source}
                          </span>
                          {hasSummary && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Summary Ready
                            </span>
                          )}
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {mat.title}
                          </h3>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          {mat.text.length.toLocaleString()} chars · Added{" "}
                          {new Date(mat.createdAt).toLocaleString()}
                        </p>

                        {mat.truncatedNote && (
                          <p className="mt-1 text-xs font-medium text-amber-700">
                            Note: {mat.truncatedNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPreviewId(isPreviewOpen ? null : mat.id)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          {isPreviewOpen ? "Hide Text" : "Preview Text"}
                        </button>
                        <Link
                          href={`/material/${mat.id}`}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-500"
                        >
                          Study Workspace →
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteMaterial(mat.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
                          aria-label={`Delete ${mat.title}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {isPreviewOpen && (
                      <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
                        {mat.text}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
