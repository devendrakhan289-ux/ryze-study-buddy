"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  STORE_EVENT,
  loadStore,
  saveStudyPlan,
  toggleStudyPlanDay,
} from "@/lib/store";
import type { PlanDay, StudyPlan, StudyStoreData } from "@/lib/types";

function getLocalYmdOffset(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function StudyPlanPage() {
  const [store, setStore] = useState<StudyStoreData | null>(null);
  const [minDate, setMinDate] = useState<string>("");
  const [examDate, setExamDate] = useState<string>("");
  const [hoursPerDay, setHoursPerDay] = useState<number>(2);
  const [selectedTitles, setSelectedTitles] = useState<string[] | null>(null);
  const [customTopic, setCustomTopic] = useState<string>("");

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const next = loadStore();
      setStore(next);
      setMinDate(getLocalYmdOffset(0));
      setExamDate((prev) => prev || getLocalYmdOffset(5));
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    return () => window.removeEventListener(STORE_EVENT, sync);
  }, []);

  const savedMaterials = store?.materials ?? [];
  const activeSelection =
    selectedTitles ?? savedMaterials.map((m) => m.title);

  function toggleMaterialTitle(title: string) {
    const base = activeSelection;
    if (base.includes(title)) {
      setSelectedTitles(base.filter((t) => t !== title));
    } else {
      setSelectedTitles([...base, title]);
    }
  }

  async function handleGeneratePlan(e: React.FormEvent) {
    e.preventDefault();
    if (generating) return;

    const finalTitles = [
      ...activeSelection,
      ...(customTopic.trim() ? [customTopic.trim()] : []),
    ];

    if (finalTitles.length === 0) {
      setErrorMsg(
        "Please select at least one uploaded course material or type a custom exam topic."
      );
      return;
    }

    setGenerating(true);
    setErrorMsg(null);

    try {
      const todayDate = getLocalYmdOffset(0);
      const customApiKey = store?.settings.apiKey;

      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examDate,
          todayDate,
          materialTitles: finalTitles,
          hoursPerDay,
          ...(customApiKey ? { apiKey: customApiKey } : {}),
        }),
      });

      const payload = (await res.json()) as {
        days?: PlanDay[];
        modelUsed?: string;
        error?: string;
      };

      if (!res.ok || !payload.days) {
        setErrorMsg(payload.error || `Failed to generate study plan (HTTP ${res.status}).`);
        return;
      }

      saveStudyPlan({
        examDate,
        hoursPerDay,
        materialTitles: finalTitles,
        days: payload.days,
        modelUsed: payload.modelUsed,
      });
      setCustomTopic("");
    } catch (err) {
      setErrorMsg((err as Error).message || "Network error while generating study plan.");
    } finally {
      setGenerating(false);
    }
  }

  const activePlan: StudyPlan | null = store?.plans[0] ?? null;
  const totalDays = activePlan?.days.length ?? 0;
  const completedDays = activePlan
    ? activePlan.days.filter((d) => d.done).length
    : 0;
  const progressPercent =
    totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          AI Study Planner · Anti-Burnout Spaced Review
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Exam Study Plan
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Set your exam date and realistic daily focus budget. Ryze Study Buddy maps your uploaded
          course materials into a balanced day-by-day checklist that prevents last-minute cramming.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Plan Generator Form */}
        <form
          onSubmit={handleGeneratePlan}
          className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            Configure Your Schedule
          </h2>

          <div>
            <label
              htmlFor="exam-date-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Target Exam Date
            </label>
            <input
              id="exam-date-input"
              type="date"
              min={minDate || undefined}
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="hours-per-day"
              className="block text-xs font-semibold text-slate-700"
            >
              Daily Study Budget: <span className="text-indigo-700">{hoursPerDay} hrs/day</span>
            </label>
            <input
              id="hours-per-day"
              type="range"
              min={1}
              max={6}
              step={0.5}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(Number(e.target.value))}
              className="mt-2 w-full accent-indigo-600"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>1 hr (Light review)</span>
              <span>3 hrs (Balanced)</span>
              <span>6 hrs (Intensive)</span>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Course Materials to Include ({activeSelection.length} selected)
            </span>
            {savedMaterials.length === 0 ? (
              <p className="mt-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No uploaded materials yet.{" "}
                <Link href="/" className="font-semibold text-indigo-600 underline">
                  Add materials on Home
                </Link>{" "}
                or enter a custom topic below.
              </p>
            ) : (
              <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                {savedMaterials.map((m) => {
                  const checked = activeSelection.includes(m.title);
                  return (
                    <li key={m.id}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs font-medium text-slate-800 hover:border-indigo-300">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMaterialTitle(m.title)}
                          className="mt-0.5 accent-indigo-600"
                        />
                        <span className="min-w-0 flex-1 break-words">{m.title}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="custom-topic"
              className="block text-xs font-semibold text-slate-700"
            >
              Additional Topic / Chapter (Optional)
            </label>
            <input
              id="custom-topic"
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="e.g., Midterm Practice Problem Set 2"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
            >
              <p className="font-bold">Could not build study plan</p>
              <p className="mt-1">{errorMsg}</p>
              <Link
                href="/settings"
                className="mt-2 inline-flex rounded-lg bg-amber-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Open Settings
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating
              ? "Building Daily Review Schedule..."
              : activePlan
                ? "✨ Regenerate Study Plan"
                : "✨ Generate Daily Study Plan"}
          </button>
        </form>

        {/* Right: Active Daily Plan Checklist */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          {!activePlan && !generating ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-16 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No study plan generated yet
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Pick your target exam date and click &ldquo;Generate Daily Study Plan&rdquo; to
                build a checkable day-by-day revision roadmap.
              </p>
            </div>
          ) : generating ? (
            <div className="space-y-4">
              <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200" />
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="space-y-2 rounded-xl border border-slate-200 p-4"
                >
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : (
            activePlan && (
              <div className="space-y-5">
                {/* Progress Overview */}
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Daily Review Roadmap · Exam on {activePlan.examDate}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {activePlan.hoursPerDay ?? 2} hrs/day budget
                        {activePlan.modelUsed ? ` · Model: ${activePlan.modelUsed}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700 shadow-2xs">
                      {completedDays} / {totalDays} Days Done ({progressPercent}%)
                    </span>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-indigo-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Day Cards */}
                <ul className="space-y-3">
                  {activePlan.days.map((day, idx) => {
                    const isExamDay = day.date === activePlan.examDate;
                    return (
                      <li
                        key={`${day.date}-${idx}`}
                        className={`rounded-xl border p-4 transition ${
                          day.done
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                        }`}
                      >
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={day.done}
                            onChange={() => toggleStudyPlanDay(activePlan.id, idx)}
                            className="mt-1 h-4 w-4 rounded accent-emerald-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                                Day {idx + 1}
                              </span>
                              <span className="text-sm font-bold text-slate-900">
                                {day.date}
                              </span>
                              {isExamDay && (
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                  Exam Day
                                </span>
                              )}
                              {day.done && (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                  ✓ Completed
                                </span>
                              )}
                            </div>

                            <ul
                              className={`mt-2.5 space-y-1.5 text-xs leading-relaxed ${
                                day.done ? "text-slate-500 line-through" : "text-slate-700"
                              }`}
                            >
                              {day.tasks.map((task, tIdx) => (
                                <li key={tIdx} className="flex items-start gap-2">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                                  <span>{task}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
