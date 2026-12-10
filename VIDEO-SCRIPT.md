# VIDEO-SCRIPT.md — Ryze Study Buddy, 2-minute demo video

**Total: 120 seconds. Screen recording of the real app — real clicks, real
AI answers, English narration. No face needed; the screen is the demo.**
Record at 1280×800 (or 1080p), clean browser, fresh profile so the flow
starts empty. Label any sped-up waiting on screen ("waiting sped up 4×").
Do not stage screenshots as a run; every answer on screen must be a real
response to a real click.

Flow (the order the judges should see): **upload notes → summary → quiz
grading → Q&A anti-hallucination → study plan.**

| Time | On screen | Narration (draft) |
|---|---|---|
| 0:00–0:10 | Title card: "Ryze Study Buddy — study from your own notes, not from a chatbot's imagination" | "I read the lecture, and by exam week I've forgotten half of it. A chatbot will happily fill the gaps — by inventing them." |
| 0:10–0:30 | Home page. Click "Try Built-in Sample Lecture" — the CS 301 Virtual Memory notes load and the workspace opens. | "So I built a study buddy that only knows what my notes say. Here's a real lecture — virtual memory, paging, the TLB. One click and it's my study material." |
| 0:30–0:55 | Summary tab. Click "Generate Chapter Summary". Bullets and key terms appear. | "First, a summary — key takeaways and key terms, pulled strictly from the lecture. Nothing in here comes from outside the notes." |
| 0:55–1:20 | Quiz tab. Click "Generate Practice Quiz" — 5 multiple-choice, 2 short-answer. Answer them, click "Submit & Grade". Score banner and per-question explanations appear. | "Then a quiz — five multiple-choice, two short-answer, all from this lecture. I answer, I submit, and it grades instantly — with an explanation for every question, not just a score." |
| 1:20–1:40 | Q&A tab. Ask "What is a TLB hit?" — grounded answer, labelled "Grounded in Lecture". Then click the anti-hallucination starter ("How does BGP border gateway routing work?") — the refusal appears: "Not in Uploaded Material". | "And the tutor answers only from my notes. Ask about the TLB — grounded answer. Ask about BGP routing, which isn't in this lecture — and it refuses, instead of inventing an answer. That's the whole point." |
| 1:40–1:55 | Plan page. Pick an exam date, 2 hours a day, click "Generate Daily Study Plan". A day-by-day checklist appears; check one day's box. | "Finally, the exam plan. Exam date, two hours a day — and I get a day-by-day checklist. Check a day off, it stays checked." |
| 1:55–2:00 | End card: name, links (GitHub + live demo), "Ryze Hacks 2026 · AI in Education". | "Ryze Study Buddy — study from your own notes. Try it live." |

## Production notes

- 1080p preferred, 16:9. English, clear audio. Unlisted YouTube link for
  the Devpost submission.
- The live demo already has an API key configured, so all four AI features
  work out of the box for the recording.
- If a call is slow, cut the waiting (label it) — never fake the answer.
- Keep narration to what is on screen; no claims the video does not show.
- The sample lecture is a real CS 301 notes excerpt bundled in the app
  (`lib/sample.ts`) — the same material the judges can load with one click.
