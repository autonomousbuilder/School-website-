interface PostLectureModalProps {
  doLaterCount: number;
  onDoAssessmentNow: () => void;
  onDoLater: () => void;
  onClose: () => void;
}

export default function PostLectureModal({
  doLaterCount,
  onDoAssessmentNow,
  onDoLater,
  onClose,
}: PostLectureModalProps) {
  const backlogFull = doLaterCount >= 3;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-2">Lecture Finished</h2>
        <p className="text-sm text-gray-600 mb-4">
          Do you want to do your assessment now or later?
        </p>

        <p className="text-xs text-gray-500 mb-4">
          Backlog: {doLaterCount}/3 active lectures set to "Do Later"
        </p>

        {backlogFull && (
          <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700 mb-4">
            Backlog full (3/3). Complete a pending assessment first.
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onDoAssessmentNow}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
          >
            Do Assessment Now
          </button>
          <button
            onClick={onDoLater}
            disabled={backlogFull}
            className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded text-sm hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Do Later
          </button>
        </div>

        <button onClick={onClose} className="mt-3 text-xs text-gray-500 hover:underline w-full">
          Dismiss
        </button>
      </div>
    </div>
  );
}
