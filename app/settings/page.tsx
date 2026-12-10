"use client";

import Link from "next/link";
import { useState } from "react";
import { loadStore, saveCustomApiKey } from "@/lib/store";

export default function SettingsPage() {
  const [apiKey, setApiKey] = useState<string>(() => loadStore().settings.apiKey ?? "");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveCustomApiKey(apiKey);
    setSavedNotice(
      apiKey.trim()
        ? "Custom Gemini API key saved locally in your browser."
        : "Custom API key cleared. Server environment key will be used if configured."
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link
          href="/"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          ← Back to Course Materials
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure an optional personal Gemini API key fallback. Your key is stored strictly in{" "}
          <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs">localStorage</code> and
          never saved on the server.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <label
            htmlFor="gemini-key"
            className="block text-sm font-semibold text-slate-800"
          >
            Custom Gemini API Key (Optional)
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            Used automatically when the server does not have{" "}
            <code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code> set, or if public
            free-tier quota is busy.
          </p>
          <input
            id="gemini-key"
            type="password"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setSavedNotice(null);
            }}
            placeholder="Paste your AI Studio Gemini key..."
            autoComplete="off"
            className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            Save Key Locally
          </button>
          {apiKey && (
            <button
              type="button"
              onClick={() => {
                setApiKey("");
                saveCustomApiKey("");
                setSavedNotice("Custom API key cleared.");
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>

        {savedNotice && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {savedNotice}
          </p>
        )}
      </form>
    </div>
  );
}
