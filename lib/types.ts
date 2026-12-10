export type MaterialSource = "pdf" | "paste" | "sample";

export interface Material {
  id: string;
  title: string;
  source: MaterialSource;
  text: string;
  truncatedNote?: string;
  createdAt: string;
}

export interface MaterialSummary {
  bullets: string[];
  keyTerms: string[];
  modelUsed?: string;
  updatedAt?: string;
}

export interface QuizQuestion {
  type: "mcq" | "short";
  question: string;
  options?: string[];
  answer: string;
  explanation: string;
}

export interface QuestionGradeDetail {
  correct: boolean;
  feedback?: string;
}

export interface QuizAttempt {
  answers: Record<number, string>;
  grades?: Record<number, QuestionGradeDetail>;
  score: number;
  total?: number;
  at: string;
}

export interface QuizRecord {
  id: string;
  materialId: string;
  questions: QuizQuestion[];
  modelUsed?: string;
  attempts: QuizAttempt[];
}

export interface ChatMessage {
  role: "user" | "ai";
  text: string;
  inMaterial?: boolean;
  modelUsed?: string;
  at: string;
}

export interface PlanDay {
  date: string;
  tasks: string[];
  done: boolean;
}

export interface StudyPlan {
  id: string;
  examDate: string;
  hoursPerDay?: number;
  materialTitles?: string[];
  modelUsed?: string;
  days: PlanDay[];
}

export interface AppSettings {
  apiKey?: string;
}

export interface StudyStoreData {
  materials: Material[];
  summaries: Record<string, MaterialSummary>;
  quizzes: QuizRecord[];
  chats: Record<string, ChatMessage[]>;
  plans: StudyPlan[];
  settings: AppSettings;
}
