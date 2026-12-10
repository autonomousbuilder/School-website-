import { aiProviderService } from "./aiProviderService";
import { HandcuffedPageFacts } from "../types";

export interface ExtractFactsRequest {
  lectureId: string;
  pageNumber: number;
  pageText: string;
  abortSignal?: AbortSignal;
}

export const DEFAULT_HANDCUFFED_PROMPT = `
You are the Handcuffed AI. Extract ONLY literal claims, definitions, and cause-and-effect rules strictly from the provided text. Do NOT invent, paraphrase, or add external knowledge.

Response must be strict JSON with this exact schema:
{
  "claims": ["string"],
  "definitions": ["string"],
  "causalityRules": ["string"]
}

Rules:
- claims: literal statements that are presented as facts in the text.
- definitions: key terms being defined.
- causalityRules: "X causes Y" or "X is caused by Y" statements strictly from the text.
- If the text contains no such items in a category, use an empty array [].
- Do NOT include any reasoning, analysis, or meta-text in the JSON.
- Temperature must be 0.
`;

export async function extractPageFacts(request: ExtractFactsRequest): Promise<HandcuffedPageFacts> {
  if (!aiProviderService.isConfigured()) {
    throw new Error("AI provider not configured. Please set your API key in Global Settings first.");
  }

  const provider = aiProviderService.getProvider();
  if (!provider) {
    throw new Error("No AI provider configured.");
  }

  // Build the prompt
  const prompt = `${DEFAULT_HANDCUFFED_PROMPT}\n\n--- PDF PAGE ${request.pageNumber} TEXT BEGINS ---\n${request.pageText}\n--- PDF PAGE ${request.pageNumber} TEXT ENDS ---\n\nExtract claims/definitions/causality rules from the text above. Output ONLY the JSON object.`;

  try {
    const response = await aiProviderService.generateContent({
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      responseMimeType: "application/json",
      abortSignal: request.abortSignal,
    });

    const parsed = JSON.parse(response.content);

    if (!Array.isArray(parsed?.claims) || !Array.isArray(parsed?.definitions) || !Array.isArray(parsed?.causalityRules)) {
      throw new Error("Handcuffed extractor returned JSON missing required arrays (claims/definitions/causalityRules).");
    }

    const facts: HandcuffedPageFacts = {
      pageNumber: request.pageNumber,
      claims: parsed.claims,
      definitions: parsed.definitions,
      causalityRules: parsed.causalityRules,
      extractedAt: new Date().toISOString(),
    };

    return facts;
  } catch (err: any) {
    // Re-throw with context but surface the original error message
    const originalMessage = err?.message || "Unknown error during Handcuffed extraction";
    throw new Error(`Handcuffed extraction failed (page ${request.pageNumber}): ${originalMessage}`);
  }
}
