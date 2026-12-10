import { useState, useEffect } from "react";
import { useLectureStore } from "../../../stores/lectureStore";
import { useAppStore } from "../../../stores/appStore";

interface ThreeQuestionFormProps {
  lectureId: string;
  currentAnswers: any;
  onAnswersChange: (answers: any) => void;
  onSubmit: (answers: any) => void;
  isSubmitting: boolean;
}

export default function ThreeQuestionForm({
  lectureId,
  currentAnswers,
  onAnswersChange,
  onSubmit,
  isSubmitting,
}: ThreeQuestionFormProps) {
  const { geminiApiKey } = useAppStore();
  const { updateLecture } = useLectureStore();

  const debouncedAnswersKey = `comprehension-answers-${lectureId}`;

  const [answers, setAnswers] = useState(currentAnswers || {
    learned: "",
    confused: "",
    summary: "",
  });
  const [saveStatus, setSaveStatus] = useState("");

  useEffect(() => {
    setAnswers(currentAnswers || { learned: "", confused: "", summary: "" });
  }, [currentAnswers]);

  const handleChange = (field: string, value: string) => {
    const next = { ...answers, [field]: value };
    setAnswers(next);
    onAnswersChange(next);

    const debouncedSave = setTimeout(() => {
      localStorage.setItem(debouncedAnswersKey, JSON.stringify(next));
      updateLecture(lectureId, { assessmentAnswers: next });
      setSaveStatus("Saved");
    }, 500);

    return () => clearTimeout(debouncedSave);
  };

  // Restore from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(debouncedAnswersKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setAnswers(parsed);
        onAnswersChange(parsed);
        setSaveStatus("Restored draft");
      } catch {
        // ignore parse errors
      }
    }
  }, [lectureId, debouncedAnswersKey, onAnswersChange]);

  if (!geminiApiKey.trim()) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded p-4">
        <p className="text-sm text-yellow-800">
          Please configure your Gemini API key in Settings to access assessments.
        </p>
      </div>
    );
  }

  const allAnswered =
    answers.learned.trim() &&
    answers.confused.trim() &&
    answers.summary.trim();

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6 space-y-4">
      <h3 className="text-lg font-semibold">Step 1: Reflection Questions</h3>
      <p className="text-sm text-gray-600 mb-4">
        Please answer all three questions honestly before submitting.
      </p>

      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            1. What did you actually learn from this lecture?
          </label>
          <textarea
            value={answers.learned}
            onChange={(e) => handleChange("learned", e.target.value)}
            className="w-full border border-gray-300 rounded p-2 text-sm h-24"
            placeholder="Type your answer here..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            2. What part still feels confusing or unclear?
          </label>
          <textarea
            value={answers.confused}
            onChange={(e) => handleChange("confused", e.target.value)}
            className="w-full border border-gray-300 rounded p-2 text-sm h-24"
            placeholder="Type your answer here..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            3. Give a brief summary of the topic in your own words.
          </label>
          <textarea
            value={answers.summary}
            onChange={(e) => handleChange("summary", e.target.value)}
            className="w-full border border-gray-300 rounded p-2 text-sm h-24"
            placeholder="Type your answer here..."
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-medium ${allAnswered ? "text-green-600" : "text-red-500"}`}
        >
          {allAnswered ? "All questions answered" : "All three questions are required"}
        </span>
        {saveStatus && <span className="text-xs text-gray-500">{saveStatus}</span>}
      </div>

      <button
        onClick={() => onSubmit(answers)}
        disabled={!allAnswered || isSubmitting}
        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-medium hover:bg-blue-700 disabled:opacity-50 w-full"
      >
        {isSubmitting ? "Generating Exam Survival Kit..." : "Submit & Generate Kit"}
      </button>
    </div>
  );
}