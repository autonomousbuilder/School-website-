import { aiProviderService } from "./aiProviderService";
import { extractPageFacts } from "./handcuffedExtractor";
import { VerifiedAnswer, VerifiedClaim } from "../types";
import { databaseService } from "./databaseService";

function normalizeQuestion(q: string): string {
  return q.toLowerCase().trim().replace(/[^\w\s]/g, "").replace(/\s+/g, " ");
}

export async function verifyAnswerAgainstLecture(
  lectureId: string,
  title: string,
  pageNumber: number,
  question: string,
  userAnswer: string
): Promise<VerifiedAnswer> {
  const normalizedQ = normalizeQuestion(question);

  const cached = await databaseService.getCachedQA(lectureId, pageNumber, normalizedQ);
  if (cached) {
    const verifiedClaims: VerifiedClaim[] = (cached.response.claims || []).map((claim: VerifiedClaim) => ({
      statement: claim.statement,
      page: claim.page,
      verified: claim.verified,
    }));
    return { answer: cached.response.answer, claims: verifiedClaims };
  }

  let claims: VerifiedClaim[] = [];
  try {
    const extractedFacts = await extractPageFacts({
      lectureId,
      pageNumber,
      pageText: "",
    });
    if (extractedFacts && extractedFacts.claims) {
      claims = extractedFacts.claims.map((c: string) => ({
        statement: c,
        page: pageNumber,
        verified: true,
      }));
    }
  } catch {}

  if (claims.length === 0) {
    try {
      const response = await aiProviderService.generateContent({
        messages: [{ role: "user", content: `Verify: Q="${question}" A="${userAnswer}" Lecture="${title}" Page=${pageNumber}. Respond JSON: {supported:boolean, supportingClaim:string|null}` }],
        temperature: 0,
        responseMimeType: "application/json",
      });
      const parsed = JSON.parse(response.content);
      if (parsed.supported) {
        claims = [{ statement: parsed.supportingClaim || "Answer supported", page: pageNumber, verified: true }];
      } else {
        claims = [{ statement: parsed.supportingClaim || "Answer not supported", page: pageNumber, verified: false }];
      }
    } catch {}
  }

  const verifiedAnswer: VerifiedAnswer = { answer: userAnswer, claims };
  await databaseService.storeCachedQA(
    lectureId,
    pageNumber,
    normalizedQ,
    { answer: userAnswer, claims } as any
  );
  return verifiedAnswer;
}

export { normalizeQuestion };
