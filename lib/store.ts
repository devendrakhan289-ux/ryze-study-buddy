import type { Material, MaterialSource, MaterialSummary, StudyStoreData } from "./types";

export const STORE_KEY = "ryze-study-buddy:v1";
export const STORE_EVENT = "ryze-study-buddy:updated";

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
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `mat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const item: Material = {
    id,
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
