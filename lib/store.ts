import type {
  ChatMessage,
  Material,
  MaterialSource,
  MaterialSummary,
  PlanDay,
  QuizAttempt,
  QuizQuestion,
  QuizRecord,
  StudyPlan,
  StudyStoreData,
} from "./types";

export const STORE_KEY = "ryze-study-buddy:v1";
export const STORE_EVENT = "ryze-study-buddy:updated";

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function emptyStore(): StudyStoreData {
  return {
    materials: [],
    summaries: {},
    quizzes: [],
    chats: {},
    plans: [],
    settings: {},
  };
}

export function loadStore(): StudyStoreData {
  if (typeof window === "undefined") {
    return emptyStore();
  }
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<StudyStoreData>;
    if (!parsed || typeof parsed !== "object") return emptyStore();

    return {
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      summaries:
        parsed.summaries && typeof parsed.summaries === "object" ? parsed.summaries : {},
      quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
      chats: parsed.chats && typeof parsed.chats === "object" ? parsed.chats : {},
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      settings:
        parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {},
    };
  } catch {
    return emptyStore();
  }
}

export function saveStore(data: StudyStoreData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(STORE_EVENT));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addMaterial(input: {
  title: string;
  source: MaterialSource;
  text: string;
  truncatedNote?: string;
}): Material {
  const store = loadStore();
  const item: Material = {
    id: makeId("mat"),
    title: input.title.trim() || "Untitled Lecture Notes",
    source: input.source,
    text: input.text,
    truncatedNote: input.truncatedNote,
    createdAt: new Date().toISOString(),
  };

  store.materials = [item, ...store.materials];
  saveStore(store);
  return item;
}

export function deleteMaterial(materialId: string): StudyStoreData {
  const store = loadStore();
  store.materials = store.materials.filter((m) => m.id !== materialId);
  delete store.summaries[materialId];
  delete store.chats[materialId];
  store.quizzes = store.quizzes.filter((q) => q.materialId !== materialId);
  saveStore(store);
  return store;
}

export function saveMaterialSummary(
  materialId: string,
  summary: MaterialSummary
): StudyStoreData {
  const store = loadStore();
  store.summaries[materialId] = {
    ...summary,
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return store;
}

export function saveGeneratedQuiz(
  materialId: string,
  questions: QuizQuestion[],
  modelUsed?: string
): QuizRecord {
  const store = loadStore();
  const record: QuizRecord = {
    id: makeId("quiz"),
    materialId,
    questions,
    modelUsed,
    attempts: [],
  };
  // Keep latest quiz for this material at the front while preserving earlier materials' quizzes
  store.quizzes = [
    record,
    ...store.quizzes.filter((q) => q.materialId !== materialId),
  ];
  saveStore(store);
  return record;
}

export function saveQuizAttempt(quizId: string, attempt: QuizAttempt): StudyStoreData {
  const store = loadStore();
  store.quizzes = store.quizzes.map((q) =>
    q.id === quizId ? { ...q, attempts: [attempt, ...q.attempts] } : q
  );
  saveStore(store);
  return store;
}

export function appendChatMessages(
  materialId: string,
  messages: ChatMessage[]
): StudyStoreData {
  const store = loadStore();
  const existing = store.chats[materialId] ?? [];
  store.chats[materialId] = [...existing, ...messages];
  saveStore(store);
  return store;
}

export function clearMaterialChat(materialId: string): StudyStoreData {
  const store = loadStore();
  store.chats[materialId] = [];
  saveStore(store);
  return store;
}

export function saveStudyPlan(input: {
  examDate: string;
  hoursPerDay: number;
  materialTitles: string[];
  days: PlanDay[];
  modelUsed?: string;
}): StudyPlan {
  const store = loadStore();
  const plan: StudyPlan = {
    id: makeId("plan"),
    examDate: input.examDate,
    hoursPerDay: input.hoursPerDay,
    materialTitles: input.materialTitles,
    modelUsed: input.modelUsed,
    days: input.days,
  };
  store.plans = [plan, ...store.plans.slice(0, 4)];
  saveStore(store);
  return plan;
}

export function toggleStudyPlanDay(planId: string, dayIndex: number): StudyStoreData {
  const store = loadStore();
  store.plans = store.plans.map((p) => {
    if (p.id !== planId) return p;
    const nextDays = p.days.map((d, idx) =>
      idx === dayIndex ? { ...d, done: !d.done } : d
    );
    return { ...p, days: nextDays };
  });
  saveStore(store);
  return store;
}

export function saveCustomApiKey(apiKey: string): StudyStoreData {
  const store = loadStore();
  const trimmed = apiKey.trim();
  if (trimmed) {
    store.settings = { ...store.settings, apiKey: trimmed };
  } else {
    const nextSettings = { ...store.settings };
    delete nextSettings.apiKey;
    store.settings = nextSettings;
  }
  saveStore(store);
  return store;
}
