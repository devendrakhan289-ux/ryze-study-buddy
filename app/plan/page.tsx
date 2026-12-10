import Link from "next/link";

export default function PlanPlaceholderPage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        Scheduled Milestone — Step 5
      </span>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Exam Study Plan</h1>
      <p className="mt-2 text-sm text-slate-600">
        Day-by-day spaced review schedules mapped from your exam date and uploaded course materials
        will be unlocked in the Study Plan milestone.
      </p>
      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          ← Go to Course Materials
        </Link>
      </div>
    </div>
  );
}
