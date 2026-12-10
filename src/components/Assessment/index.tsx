import { useState, useEffect } from "react";
import { useLectureStore } from "../../stores/lectureStore";
import { LectureMetadata } from "../../types";
import ThreeQuestionForm from "./ThreeQuestionForm";
import QuizSection from "./QuizSection";

interface AssessmentProps {
  lecture: LectureMetadata;
  onClose: () => void;
}

export default function Assessment({ lecture, onClose }: AssessmentProps) {
  const { updateLecture } = useLectureStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [answers, setAnswers] = useState(lecture.assessmentAnswers || {
    learned: "",
    confused: "",
    summary: "",
  });

  useEffect(() => {
    if (lecture.assessmentResults) {
      setStep(2);
    }
  }, [lecture]);

  async function handleStep1Submit(answers: any) {
    updateLecture(lecture.lectureId, {
      assessmentAnswers: answers,
    });
    setStep(2);
  }

  function handleStep2Complete() {
    setStep(3);
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6">
      <h2 className="text-xl font-semibold mb-4">
        Lecture Assessment — {lecture.title}
      </h2>

      {step === 1 && (
        <ThreeQuestionForm
          lectureId={lecture.lectureId}
          currentAnswers={answers}
          onAnswersChange={setAnswers}
          onSubmit={handleStep1Submit}
          isSubmitting={false}
        />
      )}

      {step === 2 && (
        <QuizSection
          lecture={lecture}
          answers={answers}
          onComplete={handleStep2Complete}
        />
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Completion Lock</h3>
          <p className="text-sm text-gray-600">
            Quiz complete. Mark this lecture as complete to lock in your progress.
          </p>
          <QuizSection
            lecture={lecture}
            answers={answers}
            onComplete={() => {
              updateLecture(lecture.lectureId, {
                status: "Complete",
                doLater: false,
                completedAt: new Date().toISOString(),
              });
              onClose();
            }}
          />
        </div>
      )}

      <button
        onClick={onClose}
        className="mt-4 text-xs text-gray-500 hover:underline"
      >
        Close Assessment
      </button>
    </div>
  );
}