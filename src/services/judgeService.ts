import { aiProviderService } from "./aiProviderService";

/**
 * Judge AI: evaluates learner responses, identifies gaps,
 * and suggests targeted review (no numeric grading).
 */
export interface JudgeEvaluationInput {
  lectureTitle: string;
  question: string;
  userAnswer: string;
  context: {
    graspedConcepts: string[];
    frictionTriggers: string[];
  };
}

export interface JudgeEvaluationResult {
  isCorrect: boolean;
  feedback: string;
  gapAreas: string[];
  suggestedReview: string[];
}

export async function evaluateAnswer(input: JudgeEvaluationInput): Promise<JudgeEvaluationResult> {
  if (!aiProviderService.isConfigured()) {
    throw new Error("AI provider not configured");
  }

  const systemPrompt = "You are a Judge AI. Evaluate learner answers conceptually. Return zero-grade feedback: concept-by-concept analysis, not scores. Focus on what's missing, confused, or correct.";

  try {
    const response = await aiProviderService.generateContent({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Lecture: ${input.lectureTitle}\nQuestion: ${input.question}\nUser answer: ${input.userAnswer}\nGrasped concepts: ${input.context.graspedConcepts.join(", ") || "none"}\nFriction triggers: ${input.context.frictionTriggers.join(", ") || "none"}\n\nRespond JSON: {isCorrect: boolean, feedback: string, gapAreas: string[], suggestedReview: string[]}` },
      ],
      temperature: 0.2,
      responseMimeType: "application/json",
    });

    const parsed = JSON.parse(response.content);
    return {
      isCorrect: parsed.isCorrect ?? false,
      feedback: parsed.feedback || "Could not evaluate.",
      gapAreas: parsed.gapAreas || [],
      suggestedReview: parsed.suggestedReview || [],
    };
  } catch (err: any) {
    throw new Error(err?.message || "Judge evaluation failed");
  }
}

export const judgeService = {
  evaluate: evaluateAnswer,
};

