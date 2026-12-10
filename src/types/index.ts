export type LectureStatus = "Pending" | "Half" | "Complete";

export interface Course {
  id: string;
  name: string;
  createdAt: string;
  lectureIds: string[];
}

export interface LectureMetadata {
  lectureId: string;
  courseId: string;
  title: string;
  scheduledMinutes: number;
  status: LectureStatus;
  createdAt: string;
  halfAt?: string;
  completedAt?: string;
  doLater: boolean;
  pdfFileName?: string;
  audioFileName?: string;
  chatHistory?: ChatMessage[];
  assessmentAnswers?: AssessmentAnswers;
  assessmentResults?: AssessmentResults;
  userQuizAnswers?: Record<string, string>;
  lastSynced: string;
  attendanceExpiresAt?: string;
  pdfPageCount?: number;
  audioDurationSeconds?: number;
  listenedProgressSeconds?: number;
  handcuffedFacts?: Record<number, HandcuffedPageFacts>;
  handcuffedExtractionStatus?: "pending" | "in_progress" | "complete" | "failed";
}

export interface HandcuffedPageFacts {
  pageNumber: number;
  claims: string[];
  definitions: string[];
  causalityRules: string[];
  extractedAt: string;
}

export interface StoredFile {
  lectureId: string;
  fileType: "pdf" | "audio";
  fileName: string;
  fileData: string; // base64
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface AssessmentAnswers {
  learned: string;
  confused: string;
  summary: string;
}

export interface AssessmentResults {
  simplerExplanation: string;
  thingsToJot: string[];
  thingsToMemorize: string[];
  quizQuestions: QuizQuestion[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  correctAnswer: string;
  userAnswer?: string;
}

export interface GeminiResponse {
  content: string;
  candidates?: any[];
}

export interface AppSettings {
  geminiApiKey: string;
  aiBrainProfile: string;
}

export type StatusCount = Record<LectureStatus, number>;

// Universal AI Provider
export type AIProvider = "openrouter" | "gemini" | "groq" | "openai";

export interface AIProviderConfig {
  provider: AIProvider;
  apiKey: string;
  modelId?: string; // optional override; blank = auto
}

export interface VerifiedClaim {
  statement: string;
  page: number;
  verified: boolean;
}

export interface VerifiedAnswer {
  answer: string;
  claims: VerifiedClaim[];
}

export interface CachedQA {
  lectureId: string;
  pageNumber: number;
  normalizedQuestion: string;
  response: VerifiedAnswer;
  timestamp: string;
}

// Learner Context (silent, never exposed in UI)
export interface LearnerContext {
  graspedConcepts: string[];
  frictionTriggers: string[];
  effectiveAnalogies: string[];
}
