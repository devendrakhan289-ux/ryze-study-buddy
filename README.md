# Ryze Study Buddy — Grounded AI Course Assistant

> **Ryze Hacks 2026 Submission** · Division: **Undergraduate (19–22)**  
> **Themes**: **AI in Education** + **Student Wellbeing and Productivity**  
> **Live Production App**: https://ryze-study-buddy.vercel.app  
> **Public Repository**: https://github.com/devendrakhan289-ux/ryze-study-buddy

Upload university lecture PDFs (English & CJK supported) or paste class notes → generate **strictly grounded chapter takeaways & key terms**, take **auto-graded MCQ + short-answer practice quizzes**, ask **zero-hallucination Q&A** bounded to your notes, and build **anti-burnout daily exam study plans**.

![Ryze Study Buddy — Home & Course Library](./screenshots/01-home-materials.png)

---

## Why We Built Ryze Study Buddy (Real Student Problem & Impact)

During midterms and finals, university students face three compounding problems:

1. **Information Overload from Dense Slide Decks**: Turning 40-page PDF lecture handouts into actionable revision notes takes hours of passive re-reading instead of active recall.
2. **LLM Hallucinations Hurt Exam Prep**: Generic AI chatbots frequently invent off-syllabus definitions, mix conventions across textbooks, or confidently guess answers that contradict a professor's actual lecture slides.
3. **Last-Minute Cramming & Burnout**: Without a realistic daily schedule mapped to their actual course files and available hours, students cram the night before exams—hurting both academic performance and mental wellbeing.

**Ryze Study Buddy** solves all three in a single zero-login workspace: every summary, quiz question, explanation, and tutor answer is **strictly anchored to the student's uploaded course material**, paired with a realistic daily revision planner that paces workload up to exam day.

---

## Core Features (All Live & Zero-Setup to Try)

> **Judge Quick-Try Tip**: Open https://ryze-study-buddy.vercel.app and click **"⚡ Try Built-in Sample Lecture"**—no login, no PDF hunt, and no API key required!

### 1. Client-Side PDF & Notes Ingestion (English + CJK Unicode Support)
- **Browser-Native PDF Extraction**: Extracts selectable text directly in the browser using `pdfjs-dist` Web Workers with 169 bundled Adobe CJK CMap tables and `NFKC` Unicode normalization—eliminating serverless Lambda worker crashes and garbled non-English lecture fonts.
- **Smart Guardrails**: Automatically detects image-only scanned PDFs with a friendly paste fallback, caps oversized books at 30 pages / 60,000 characters with clear truncation notices, and persists everything locally under a versioned `localStorage` schema (`ryze-study-buddy:v1`).
- **3 Input Modes**: Upload PDF, Paste Lecture Notes, or 1-Click Built-in Sample Lecture (*CS 301 — Virtual Memory, Paging & TLB Architecture*).

### 2. Grounded Chapter Summary (`POST /api/summarize`)
- Distills uploaded lecture text into **5–8 high-yield takeaway bullets** and **5–10 core terminology definitions** (`Term — Definition`).
- Enforces strict material-only system constraints + schema-validated JSON output so outside terminology is never fabricated.

![Grounded Chapter Summary](./screenshots/02-chapter-summary.png)

### 3. Practice Quiz with Instant Dual-Layer Grading (`POST /api/quiz`)
- Generates **5 Multiple-Choice Questions (MCQs)** + **2 Short-Answer Questions** in one click.
- **Instant Hybrid Assessment**:
  - **MCQs**: Deterministic instant grading with normalized option matching.
  - **Short-Answer**: Semantic AI rubric evaluation against the reference answer and source lecture—rewarding accurate student paraphrasing while pinpointing missed concepts.
- Saves timestamped attempt scores (`Saved Attempts`), reveals full reference answers and source-backed explanations, and supports 1-click **Retry This Quiz** or **Generate New Quiz**.

![Practice Quiz & Instant Grading](./screenshots/03-practice-quiz.png)

### 4. Source-Grounded Q&A Tutor with Hallucination Refusal (`POST /api/chat`)
- Answers student questions strictly using facts, formulas, and mechanisms present in the active lecture material, labeling verified answers with **`✓ Grounded in Lecture`**.
- **Explicit Out-of-Scope Refusal**: When asked about any topic absent from the uploaded notes (try the built-in anti-hallucination test chip!), the tutor returns `inMaterial: false` (`⚠ Not in Uploaded Material`) and explicitly declines to invent external answers.

![Source-Grounded Q&A & Anti-Hallucination Refusal](./screenshots/04-grounded-qa.png)

### 5. Anti-Burnout Exam Study Planner (`POST /api/plan`)
- Takes your **Target Exam Date**, **Daily Study Budget (`1–6 hrs/day`)**, and selected **Course Materials** to generate a balanced, day-by-day revision checklist running chronologically up to Exam Day.
- Blends spaced active recall with rest buffers and light Exam-Day confidence review; interactive daily checkboxes persist across browser reloads.

![Exam Study Plan & Daily Progress](./screenshots/05-exam-study-plan.png)

---

## Architecture, Tools, APIs & AI Models Used

| Layer | Technology / Model | Purpose |
| :--- | :--- | :--- |
| **Full-Stack Framework** | **Next.js 16.5 (App Router)** + **React 19** + **TypeScript 5** | Unified responsive UI + `/api/*` Serverless Route Handlers |
| **Styling** | **Tailwind CSS v4** | Clean, accessible desktop & mobile study workspace |
| **AI SDK & Routing** | `@google/genai` SDK + OpenAI-compatible REST (`lib/ai.ts`) | Centralized multi-model router with automatic `404 / 429 / 5xx` failover |
| **Primary AI Model** | **Google Gemini (`gemini-4-hydrogen`)** | Fast, structured JSON generation (`responseSchema`) with `8192` token budget |
| **Fallback AI Models** | **DeepSeek (`deepseek-flash`, `deepseek-v4-pro`)**, **Gemini (`gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-4-carbon`)** | Resilient cross-provider failover without single-vendor downtime |
| **Schema Validation** | **Zod v4** | Strict runtime validation on every API request body and parsed LLM JSON payload |
| **PDF Processing** | **`pdfjs-dist` v6 (Legacy Worker + CMaps)** | 100% client-side PDF text extraction with full CJK font decoding |
| **Persistence & Hosting** | Browser `localStorage` (`ryze-study-buddy:v1`) + **Vercel** | Zero-database privacy-first persistence & free global edge/serverless hosting |

### Key Privacy & BYOK Fallback
Server environment keys (`GEMINI_API_KEY` / `DEEPSEEK_API_KEY`) power the live Vercel demo out of the box. Users can also paste a personal Gemini API key on `/settings`—stored exclusively in browser `localStorage` and never logged or persisted server-side.

---

## How to Run Locally

### Prerequisites
- **Node.js 20+** and `npm`
- A **Google Gemini API Key** (free tier from Google AI Studio) and/or **DeepSeek API Key**

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/devendrakhan289-ux/ryze-study-buddy.git
cd ryze-study-buddy
npm install
```

### 2. Configure `.env.local`
```bash
cp .env.example .env.local
```
Open `.env.local` and paste your key(s):
```env
GEMINI_API_KEY=your_gemini_api_key_here
DEEPSEEK_API_KEY=your_optional_deepseek_key_here
```
*(Alternatively, start the app without `.env.local` and paste a Gemini API key in the web UI under **Settings**.)*

### 3. Start the Development Server
```bash
npm run dev
```
Open http://localhost:3000 in your browser!

### 4. Production Build Check
```bash
npm run lint
npm run build
npm run start
```

---

## License

MIT License — created for **Ryze Hacks 2026**.
