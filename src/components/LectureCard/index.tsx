interface LectureCardProps {
  lecture: any;
  onRemove: () => void;
  onOpen: () => void;
}

export default function LectureCard({ lecture, onRemove, onOpen }: LectureCardProps) {
  const statusStyles: Record<string, string> = {
    Pending: "bg-gray-100 text-gray-700",
    Half: "bg-yellow-100 text-yellow-700",
    Complete: "bg-green-100 text-green-700",
  };

  return (
    <div className="border border-gray-200 rounded p-3">
      <div className="flex items-start justify-between">
        <div>
          <span className="font-medium text-sm">{lecture.title}</span>
          <span className={`ml-2 text-xs px-2 py-1 rounded ${statusStyles[lecture.status] ?? ""}`}>
            {lecture.status}
          </span>
        </div>
        <button onClick={onRemove} className="text-red-500 text-xs hover:underline">Remove</button>
      </div>
      <div className="text-xs text-gray-500 mt-1">
        Scheduled: {lecture.scheduledMinutes} min
        {lecture.halfAt && <span> | Half at: {new Date(lecture.halfAt).toLocaleString()}</span>}
        {lecture.completedAt && <span> | Completed: {new Date(lecture.completedAt).toLocaleString()}</span>}
      </div>
      {lecture.status === "Half" && (
        <button onClick={onOpen} className="mt-2 bg-purple-600 text-white text-xs px-3 py-1 rounded hover:bg-purple-700">Start Assessment</button>
      )}
      {lecture.status === "Complete" && (
        <button onClick={onOpen} className="mt-2 bg-blue-600 text-white text-xs px-3 py-1 rounded hover:bg-blue-700">View Chat Archive</button>
      )}
      {lecture.status === "Pending" && (
        <button onClick={onOpen} className="mt-2 bg-blue-600 text-white text-xs px-3 py-1 rounded hover:bg-blue-700">Start Live Companion</button>
      )}
    </div>
  );
}
