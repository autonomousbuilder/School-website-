import { aiProviderService } from "./aiProviderService";
import { LearnerContext } from "../types";

/**
 * Creative AI: generates creative, story-like explanations
 * that connect concepts (uses analogies, examples, and elaboration).
 */
export interface CreativeExplanationInput {
  lecture: { title: string; summary?: string };
  context: LearnerContext;
  tone: "warm" | "encouraging" | "neutral";
}

export interface CreativeExplanationResult {
  explanation: string;
  analogies: string[];
}

export async function generateCreativeExplanation(input: CreativeExplanationInput): Promise<CreativeExplanationResult> {
  if (!aiProviderService.isConfigured()) {
    throw new Error("AI provider not configured");
  }

  const systemPrompt = "You are a Creative AI tutor. Generate a warm, engaging explanation that connects lecture concepts via analogies. Keep answers concise but insightful.";

  try {
    const response = await aiProviderService.generateContent({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Lecture: ${input.lecture.title}\n${input.lecture.summary ? `Summary: ${input.lecture.summary}\n` : ""}\nLearner context (silent): grasped=${input.context.graspedConcepts.length} friction=${input.context.frictionTriggers.length} analogies=${input.context.effectiveAnalogies.length}` },
      ],
      temperature: 0.8,
    });
    return { explanation: response.content, analogies: [] };
  } catch (err: any) {
    throw new Error(err?.message || "Creative explanation failed");
  }
}

export const creativeAIService = {
  generateExplanation: generateCreativeExplanation,
};

