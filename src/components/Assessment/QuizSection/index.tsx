import { useState } from "react";
import { geminiService } from "../../../services/geminiService";
import { assessmentService, GenerateQuizInput } from "../../../services/assessmentService";
import { LectureMetadata } from "../../../types";
import { useLectureStore } from "../../../stores/lectureStore";

interface QuizSectionProps {
  lecture: LectureMetadata;
  answers: { learned: string; confused: string; summary: string };
  onComplete: () => void;
}

export default function QuizSection({ lecture, answers, onComplete }: QuizSectionProps) {
  const { updateLecture } = useLectureStore();
  const [results, setResults] = useState<any>(null);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, { feedback: string; isCorrect: boolean }> | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  async function handleGenerateKit() {
    setGenerating(true);
    try {
      const input: GenerateQuizInput = { lecture, answers };
      const response = await assessmentService.generateQuiz(input);
      setResults(response);
      setQuizAnswers(
        Object.fromEntries(
          response.quizQuestions.map((q: any) => [q.id, ""])
        )
      );
    } catch (err: any) {
      setEvalError(err?.message || "Failed to generate exam survival kit");
    } finally {
      setGenerating(false);
    }
  }

  async function handleEvaluate() {
    const questions = results.quizQuestions as any[];
    const prompt = `Evaluate the following quiz answers concept-by-concept. Provide zero numeric scores or grades.\n\nQuestions and user answers:\n${questions.map((q) => `Q: ${q.question}\nUser answer: ${quizAnswers[q.id] || "(no answer)"}`).join("\n\n")}\n\nReturn JSON array with questionId, feedback, isCorrect.`;

    try {
      setEvaluating(true);
      const fb = await geminiService.generateQuizFeedback({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      const fbMap: Record<string, { feedback: string; isCorrect: boolean }> = {};
      fb.forEach((f) => {
        fbMap[f.questionId] = { feedback: f.feedback, isCorrect: f.isCorrect };
      });
      setFeedback(fbMap);
      setShowFeedback(true);
      updateLecture(lecture.lectureId, {
        userQuizAnswers: quizAnswers,
      });
    } catch (err: any) {
      setEvalError(err?.message || "Evaluation failed");
    } finally {
      setEvaluating(false);
    }
  }

  function handleMarkComplete() {
    updateLecture(lecture.lectureId, {
      status: "Complete",
      doLater: false,
      completedAt: new Date().toISOString(),
    });
    onComplete();
  }

  if (!results) {
    return (
      <button
        onClick={handleGenerateKit}
        disabled={generating}
        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-medium hover:bg-blue-700 disabled:opacity-50 w-full"
      >
        {generating ? "Generating Exam Survival Kit..." : "Generate Exam Survival Kit"}
      </button>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6 space-y-4">
      <h3 className="text-lg font-semibold">Step 2: Exam Survival Kit</h3>

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold mb-2">Simpler Explanation</h4>
          <p className="text-sm text-gray-700">{results.simplerExplanation}</p>
        </div>

        <div>
          <h4 className="text-sm font-semibold mb-2">Things to Jot Down</h4>
          <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
            {results.thingsToJot.map((item: string, i: number) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold mb-2">Things to Memorize</h4>
          <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
            {results.thingsToMemorize.map((item: string, i: number) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h4 className="text-sm font-semibold mb-2">Quiz Questions</h4>
      <p className="text-xs text-gray-500 mb-3">
        Answer based on your confusion and summary gaps from above.
      </p>

      <div className="space-y-3">
        {results.quizQuestions.map((q: any) => (
          <div key={q.id} className="border border-gray-200 rounded p-3">
            <p className="text-sm font-medium mb-2">{q.question}</p>
            <textarea
              value={quizAnswers[q.id] || ""}
              onChange={(e) => setQuizAnswers({ ...quizAnswers, [q.id]: e.target.value })}
              className="w-full border border-gray-300 rounded p-2 text-sm h-24"
              placeholder="Type your answer..."
            />
            {feedback?.[q.id] && (
              <div className={`mt-2 text-xs p-2 rounded ${feedback[q.id].isCorrect ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                {feedback[q.id].feedback}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">
          Zero-grade review: concept-by-concept feedback only
        </span>
        <button
          onClick={handleEvaluate}
          disabled={evaluating}
          className="bg-purple-600 text-white px-4 py-2 rounded text-sm hover:bg-purple-700 disabled:opacity-50"
        >
          {evaluating ? "Evaluating..." : "Evaluate Answers"}
        </button>
      </div>

      {evalError && (
        <div className="bg-red-50 border border-red-200 rounded p-2 text-sm text-red-700">
          {evalError}
        </div>
      )}

      {showFeedback && (
        <button
          onClick={handleMarkComplete}
          className="w-full bg-green-600 text-white px-6 py-2 rounded text-sm font-medium hover:bg-green-700"
        >
          Mark Lecture Complete
        </button>
      )}
    </div>
  );
}
