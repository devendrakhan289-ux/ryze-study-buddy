import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ryze Study Buddy — Grounded AI Course Assistant",
  description:
    "Upload lecture PDFs or notes to generate grounded chapter summaries, practice quizzes, source-backed Q&A, and exam study plans.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
                RS
              </span>
              <div>
                <span className="block text-base font-bold tracking-tight text-slate-900">
                  Ryze Study Buddy
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  Grounded AI Study Assistant
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-1.5 text-sm font-medium">
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 text-slate-700 transition hover:bg-slate-100 hover:text-indigo-700"
              >
                Materials
              </Link>
              <Link
                href="/plan"
                className="rounded-lg px-3 py-1.5 text-slate-700 transition hover:bg-slate-100 hover:text-indigo-700"
              >
                Study Plan
              </Link>
              <Link
                href="/settings"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700"
              >
                Settings
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
