import { databaseService } from "./databaseService";
import { aiProviderService } from "./aiProviderService";
import { LectureMetadata, VerifiedClaim } from "../types";

/**
 * Assessment service: handles quiz generation, QA caching,
 * and deterministic verification as per Phase 5-6 spec.
 */

export interface QuizQuestion {
  id: string;
  question: string;
  correctAnswer: string;
}

export interface QuizResult {
  simplerExplanation: string;
  thingsToJot: string[];
  thingsToMemorize: string[];
  quizQuestions: QuizQuestion[];
}

export interface QACacheEntry {
  normalizedQuestion: string;
  response: {
    answer: string;
    claims: VerifiedClaim[];
  };
}

/** Generate quiz questions from lecture content */
export interface GenerateQuizInput {
  lecture: LectureMetadata;
  answers: { learned: string; confused: string; summary: string };
}

export async function generateQuiz(input: GenerateQuizInput): Promise<QuizResult> {
  if (!aiProviderService.isConfigured()) {
    throw new Error("AI provider not configured");
  }

  const { lecture, answers } = input;
  const systemPrompt = "Generate quiz questions based on the learner's assessment answers. Focus on conceptual understanding and key takeaways. Return JSON with quizQuestions array, simplerExplanation, thingsToJot, and thingsToMemorize.";

  try {
    const response = await aiProviderService.generateContent({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Lecture: ${lecture.title}\nLearned: ${answers.learned}\nConfused: ${answers.confused}\nSummary: ${answers.summary}` },
      ],
      temperature: 0.5,
      responseMimeType: "application/json",
    });

    const parsed = JSON.parse(response.content);
    return {
      simplerExplanation: parsed.simplerExplanation || "Review lecture notes.",
      thingsToJot: parsed.thingsToJot || [],
      thingsToMemorize: parsed.thingsToMemorize || [],
      quizQuestions: (parsed.quizQuestions || []).map((q: any) => ({
        id: q.id || crypto.randomUUID(),
        question: q.question || "",
        correctAnswer: q.correctAnswer || "",
      })),
    };
  } catch (err: any) {
    throw new Error(err?.message || "Quiz generation failed");
  }
}

/** Get cached Q&A from database */
export async function getCachedQA(lectureId: string, normalizedQ: string): Promise<QACacheEntry | null> {
  const cached = await databaseService.getCachedQA(lectureId, 0, normalizedQ);
  if (!cached) return null;
  return {
    normalizedQuestion: normalizedQ,
    response: {
      answer: cached.response.answer || "",
      claims: (cached.response.claims || []) as VerifiedClaim[],
    },
  };
}

/** Cache a verified Q&A response */
export async function cacheQA(lectureId: string, normalizedQ: string, response: QACacheEntry["response"]): Promise<void> {
  await databaseService.storeCachedQA(lectureId, 0, normalizedQ, { answer: response.answer, claims: response.claims } as any);
}

export const assessmentService = {
  generateQuiz,
  getCachedQA,
  cacheQA,
};

