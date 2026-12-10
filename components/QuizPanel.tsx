"use client";

import Link from "next/link";
import { useState } from "react";
import { saveGeneratedQuiz, saveQuizAttempt } from "@/lib/store";
import type {
  Material,
  QuestionGradeDetail,
  QuizQuestion,
  QuizRecord,
} from "@/lib/types";

interface Props {
  material: Material;
  quiz: QuizRecord | null;
  customApiKey?: string;
}

export function QuizPanel({ material, quiz, customApiKey }: Props) {
  const [generating, setGenerating] = useState(false);
  const [grading, setGrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draftAnswers, setDraftAnswers] = useState<Record<number, string>>({});
  const [submittedGrades, setSubmittedGrades] = useState<Record<
    number,
    QuestionGradeDetail
  > | null>(null);
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);

  async function handleGenerateQuiz() {
    if (generating) return;
    setGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          text: material.text,
          counts: { mcq: 5, short: 2 },
          ...(customApiKey ? { apiKey: customApiKey } : {}),
        }),
      });

      const payload = (await res.json()) as {
        questions?: QuizQuestion[];
        modelUsed?: string;
        error?: string;
      };

      if (!res.ok || !payload.questions) {
        setErrorMsg(payload.error || `Failed to generate quiz (HTTP ${res.status}).`);
        return;
      }

      saveGeneratedQuiz(material.id, payload.questions, payload.modelUsed);
      setDraftAnswers({});
      setSubmittedGrades(null);
      setSubmittedScore(null);
    } catch (err) {
      setErrorMsg((err as Error).message || "Network error while generating quiz.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleGradeSubmission(e: React.FormEvent) {
    e.preventDefault();
    if (!quiz || grading) return;

    setGrading(true);
    setErrorMsg(null);

    try {
      const grades: Record<number, QuestionGradeDetail> = {};
      const shortItemsToGrade: Array<{
        index: number;
        question: string;
        referenceAnswer: string;
        userAnswer: string;
      }> = [];

      quiz.questions.forEach((q, idx) => {
        const userAns = (draftAnswers[idx] ?? "").trim();
        if (q.type === "mcq") {
          const isCorrect =
            userAns.length > 0 &&
            userAns.toLowerCase() === q.answer.trim().toLowerCase();
          grades[idx] = {
            correct: isCorrect,
            feedback: isCorrect
              ? "Correct choice."
              : userAns
                ? "Incorrect option selected."
                : "No option selected.",
          };
        } else {
          if (!userAns) {
            grades[idx] = {
              correct: false,
              feedback: "No short-answer response provided.",
            };
          } else {
            shortItemsToGrade.push({
              index: idx,
              question: q.question,
              referenceAnswer: q.answer,
              userAnswer: userAns,
            });
          }
        }
      });

      if (shortItemsToGrade.length > 0) {
        const res = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "grade",
            text: material.text,
            items: shortItemsToGrade,
            ...(customApiKey ? { apiKey: customApiKey } : {}),
          }),
        });

        const payload = (await res.json()) as {
          grades?: Array<{ index: number; correct: boolean; feedback: string }>;
          error?: string;
        };

        if (!res.ok || !payload.grades) {
          setErrorMsg(
            payload.error || `Failed to grade short-answer questions (HTTP ${res.status}).`
          );
          setGrading(false);
          return;
        }

        for (const g of payload.grades) {
          grades[g.index] = {
            correct: g.correct,
            feedback: g.feedback,
          };
        }

        // Fill any missing index defensively
        for (const item of shortItemsToGrade) {
          if (!grades[item.index]) {
            grades[item.index] = {
              correct: false,
              feedback: "Compare your response with the reference answer below.",
            };
          }
        }
      }

      const totalScore = Object.values(grades).filter((g) => g.correct).length;
      setSubmittedGrades(grades);
      setSubmittedScore(totalScore);

      saveQuizAttempt(quiz.id, {
        answers: { ...draftAnswers },
        grades,
        score: totalScore,
        total: quiz.questions.length,
        at: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg((err as Error).message || "Network error while grading quiz.");
    } finally {
      setGrading(false);
    }
  }

  function handleRetrySameQuiz() {
    setDraftAnswers({});
    setSubmittedGrades(null);
    setSubmittedScore(null);
    setErrorMsg(null);
  }

  const questions = quiz?.questions ?? [];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Practice Quiz (5 MCQs + 2 Short Answer)
          </h2>
          <p className="text-xs text-slate-500">
            Test active recall with instant grading and lecture-grounded explanations.
            {quiz?.modelUsed ? ` (Model: ${quiz.modelUsed})` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {submittedGrades && (
            <button
              type="button"
              onClick={handleRetrySameQuiz}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              ↺ Retry This Quiz
            </button>
          )}
          <button
            type="button"
            disabled={generating || grading}
            onClick={() => void handleGenerateQuiz()}
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating
              ? "Generating 7 Questions..."
              : quiz
                ? "Generate New Quiz"
                : "✨ Generate Practice Quiz"}
          </button>
        </div>
      </div>

      {/* Past Attempts Strip */}
      {quiz && quiz.attempts.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
          <span className="font-semibold text-slate-700">Saved Attempts:</span>
          {quiz.attempts.slice(0, 5).map((att, i) => (
            <span
              key={i}
              className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 font-medium text-indigo-700"
            >
              {att.score}/{att.total ?? questions.length} ·{" "}
              {new Date(att.at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          ))}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <p className="font-bold">Quiz Action Failed</p>
          <p className="mt-1">{errorMsg}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Link
              href="/settings"
              className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Open Settings (Add API Key)
            </Link>
            <button
              type="button"
              onClick={() => void handleGenerateQuiz()}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Retry Generation
            </button>
          </div>
        </div>
      )}

      {/* Score Banner after Submission */}
      {submittedGrades && submittedScore !== null && questions.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Instant Grading Complete
            </p>
            <p className="mt-0.5 text-xl font-bold text-slate-900">
              Score: {submittedScore} / {questions.length} (
              {Math.round((submittedScore / questions.length) * 100)}%)
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetrySameQuiz}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-500"
          >
            Retry Quiz
          </button>
        </div>
      )}

      {generating && (
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="space-y-2.5 rounded-xl border border-slate-200 p-4"
            >
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!quiz && !generating && !errorMsg && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No practice quiz generated for &ldquo;{material.title}&rdquo; yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Generate Practice Quiz&rdquo; to create 5 multiple-choice and 2
            short-answer questions strictly from this lecture.
          </p>
        </div>
      )}

      {quiz && !generating && questions.length > 0 && (
        <form onSubmit={handleGradeSubmission} className="mt-6 space-y-5">
          {questions.map((q, idx) => {
            const grade = submittedGrades?.[idx];
            const selected = draftAnswers[idx] ?? "";

            return (
              <div
                key={idx}
                className={`rounded-xl border p-5 transition ${
                  grade
                    ? grade.correct
                      ? "border-emerald-300 bg-emerald-50/25"
                      : "border-rose-300 bg-rose-50/25"
                    : "border-slate-200 bg-slate-50/40"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                      Q{idx + 1}
                    </span>
                    <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                      {q.type === "mcq" ? "Multiple Choice" : "Short Answer"}
                    </span>
                  </div>

                  {grade && (
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                        grade.correct
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {grade.correct ? "✓ Correct (+1)" : "✗ Incorrect (0)"}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold leading-relaxed text-slate-900">
                  {q.question}
                </p>

                {q.type === "mcq" && Array.isArray(q.options) ? (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isChosen = selected === opt;
                      const isCorrectOpt =
                        opt.trim().toLowerCase() === q.answer.trim().toLowerCase();

                      let optionStyle =
                        "border-slate-200 bg-white hover:border-indigo-300";
                      if (grade) {
                        if (isCorrectOpt) {
                          optionStyle =
                            "border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold";
                        } else if (isChosen && !isCorrectOpt) {
                          optionStyle =
                            "border-rose-400 bg-rose-50 text-rose-950";
                        }
                      } else if (isChosen) {
                        optionStyle =
                          "border-indigo-500 bg-indigo-50 text-indigo-950 font-medium";
                      }

                      return (
                        <label
                          key={optIdx}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${optionStyle}`}
                        >
                          <input
                            type="radio"
                            name={`quiz-q-${idx}`}
                            value={opt}
                            checked={isChosen}
                            disabled={Boolean(submittedGrades)}
                            onChange={() =>
                              setDraftAnswers((prev) => ({ ...prev, [idx]: opt }))
                            }
                            className="mt-1 accent-indigo-600"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3">
                    <textarea
                      rows={3}
                      value={selected}
                      disabled={Boolean(submittedGrades)}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({
                          ...prev,
                          [idx]: e.target.value,
                        }))
                      }
                      placeholder="Write a concise 1–2 sentence answer based on the lecture..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                )}

                {/* Grading Feedback & Grounded Explanation */}
                {grade && (
                  <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-relaxed">
                    {grade.feedback && (
                      <p className="font-semibold text-slate-800">
                        Feedback:{" "}
                        <span className="font-normal text-slate-700">
                          {grade.feedback}
                        </span>
                      </p>
                    )}
                    <p className="font-semibold text-emerald-800">
                      Reference Answer:{" "}
                      <span className="font-normal text-slate-800">{q.answer}</span>
                    </p>
                    <p className="font-semibold text-indigo-800">
                      Explanation:{" "}
                      <span className="font-normal text-slate-700">
                        {q.explanation}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {!submittedGrades && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={grading}
                className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {grading ? "Grading Quiz Answers..." : "✓ Submit & Grade Quiz"}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
