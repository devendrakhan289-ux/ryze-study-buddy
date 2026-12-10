# Devpost Submission Draft — Ryze Study Buddy

**Status: DRAFT — Liu submits. Do not submit from this file.**
Event: Ryze Hacks 2026 · https://ryzehacks.devpost.com/
Track: **AI in Education** · Undergraduate (19–22) · Solo
**Ryze Submission ID: RYZE-XQ8YTX** (required — enter it in the
Submission ID field on Devpost)

---

## Title

**Ryze Study Buddy**

## Tagline

Turn course lectures into grounded study guides — summaries, quizzes, and
Q&A that never invent what your notes don't say.

## Inspiration

Lecture notes pile up, and by exam week half of them are forgotten. Generic
AI chatbots will happily "help" — and just as happily invent formulas,
definitions, and facts that were never in the lecture. I wanted a study
tool I could actually trust: one that knows only what my notes say, and
says so when it doesn't know.

## What it does

Upload a PDF lecture or paste class notes (or load the built-in CS 301
sample lecture with one click), and Ryze Study Buddy gives you four tools
that all work from your own material:

- **Grounded chapter summary** — key takeaways and key terms, extracted
  strictly from the lecture.
- **Practice quiz** — 5 multiple-choice + 2 short-answer questions
  generated from the lecture, with instant grading and an explanation for
  every question. Short answers are graded semantically by the model.
- **Grounded Q&A tutor** — answers only from your notes. A question the
  material doesn't cover gets an explicit "Not in Uploaded Material"
  refusal instead of a hallucinated answer.
- **Exam study plan** — pick an exam date and a daily study budget, get a
  day-by-day checklist with persistent checkboxes.

Everything is stored in the browser (localStorage). No database, no
accounts, no tracking.

## How I built it

- **Next.js 16.5.1** (App Router) + TypeScript + Tailwind CSS v4, deployed
  on Vercel.
- **Google Gemini** (`gemini-4-hydrogen` primary) with **DeepSeek** as a
  cross-provider fallback — one routing table in `lib/ai.ts`, automatic
  fallthrough on 404/429/5xx, JSON outputs validated with `zod`.
- **pdfjs-dist** extracts PDF text client-side in the browser (with CMap
  support for Chinese PDFs); the server routes only ever receive extracted
  text.
- Grounding is a system-level rule, not a hope: every prompt instructs the
  model to answer only from the provided material, and Q&A answers carry
  an `inMaterial` flag the UI shows as "Grounded in Lecture" or
  "Not in Uploaded Material".

## Challenges I ran into

- **Model availability moved under us.** The model I first planned on
  (`gemini-2.5-flash`) returns 404 for new API keys, so I verified every
  candidate with live probes and built the routing table around models
  that actually answer — `gemini-4-hydrogen` first, DeepSeek as fallback.
- **JSON that must parse.** Quiz and plan outputs are structured data, so
  the routes use JSON mode + `responseSchema` and validate with `zod`
  before rendering; a bad payload falls through to the next provider
  instead of crashing the page.
- **Reasoning tokens eat the output budget.** Both Gemini thinking tokens
  and DeepSeek reasoning tokens count against `max_tokens`, so limits are
  set generously (≥ 8192 for quiz JSON) — a small limit once returned
  empty text.

## Accomplishments that I'm proud of

- The anti-hallucination refusal works end to end: ask about BGP routing
  in a virtual-memory lecture and the tutor declines instead of inventing
  an answer — with a visible label, not a silent dodge.
- Four working AI features in a 7-day build, all verified against the live
  deployment with a real API key.
- A one-click sample lecture, so judges can try every feature with zero
  setup.

## What I learned

- Verify the model with a live call before building on it — a model in a
  list is not a model that answers.
- Grounding has to be enforced in the prompt and surfaced in the UI;
  otherwise "AI tutor" just means "confident liar".

## What's next for Ryze Study Buddy

- More subjects: the grounding pipeline is subject-agnostic; the next step
  is shared class libraries (a teacher uploads the course pack once).
- Spaced-repetition scheduling on top of the study plan (review intervals
  driven by quiz results).
- Multi-language lecture support — the PDF extractor already handles CJK
  text.

## Built with

Next.js · TypeScript · Tailwind CSS · Google Gemini (gemini-4-hydrogen) ·
DeepSeek · pdfjs-dist · zod · Vercel

## Links

- GitHub: https://github.com/devendrakhan289-ux/ryze-study-buddy
- Live demo: https://ryze-study-buddy.vercel.app

## Submission ID

**RYZE-XQ8YTX**
