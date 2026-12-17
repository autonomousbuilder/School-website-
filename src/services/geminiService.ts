import { GeminiResponse, AssessmentResults } from "../types";

const API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export class GeminiService {
  private apiKey: string = "";
  private systemInstruction: string = "";

  configure(apiKey: string, systemInstruction: string) {
    this.apiKey = apiKey;
    this.systemInstruction = systemInstruction;
  }

  isConfigured(): boolean {
    return this.apiKey.trim().length > 0;
  }

  async generateContent(request: {
    contents: Array<{ role: string; parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> }>;
    generationConfig?: Record<string, unknown>;
  }): Promise<GeminiResponse> {
    const url = `${API_BASE_URL}/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: this.systemInstruction
          ? { parts: [{ text: this.systemInstruction }] }
          : undefined,
        contents: request.contents,
        generationConfig: {
          responseMimeType: "text/plain",
          ...request.generationConfig,
        },
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";

    return { content: text, candidates: data?.candidates };
  }

  async generateAssessment(params: {
    contents: Array<{ role: string; parts: Array<{ text?: string }> }>;
  }): Promise<AssessmentResults> {
    const response = await this.generateContent({
      contents: params.contents,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            simplerExplanation: { type: "string" },
            thingsToJot: { type: "array", items: { type: "string" } },
            thingsToMemorize: { type: "array", items: { type: "string" } },
            quizQuestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  correctAnswer: { type: "string" },
                  userAnswer: { type: "string" },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse(response.content);
    return parsed as AssessmentResults;
  }

  async generateQuizFeedback(params: {
    contents: Array<{ role: string; parts: Array<{ text?: string }> }>;
  }): Promise<Array<{ questionId: string; feedback: string; isCorrect: boolean }>> {
    const response = await this.generateContent({
      contents: params.contents,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "array",
          items: {
            type: "object",
            properties: {
              questionId: { type: "string" },
              feedback: { type: "string" },
              isCorrect: { type: "boolean" },
            },
          },
        },
      },
    });

    const parsed = JSON.parse(response.content);
    return parsed as Array<{ questionId: string; feedback: string; isCorrect: boolean }>;
  }
}

export const geminiService = new GeminiService();