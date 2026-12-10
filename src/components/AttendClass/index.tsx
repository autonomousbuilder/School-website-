import { useState, useEffect, useRef, useCallback } from "react";
import { LectureMetadata } from "../../types";

interface AttendClassProps {
  lecture: LectureMetadata;
  onClose: () => void;
  onAssessmentPrompt: () => void;
}

export default function AttendClass({ lecture, onClose, onAssessmentPrompt }: AttendClassProps) {
  const [listenedProgress, setListenedProgress] = useState(0);
  const [attendanceStatus, setAttendanceStatus] = useState<string>("Open");
  const [showEndButton, setShowEndButton] = useState(false);
  const [showLiveCompanionToggle, setShowLiveCompanionToggle] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);

  // Check if attendance expired (1 week window)
  useEffect(() => {
    if (!lecture.attendanceExpiresAt) {
      setAttendanceStatus("Open");
      return;
    }
    const expires = new Date(lecture.attendanceExpiresAt);
    const now = new Date();
    setAttendanceStatus(now >= expires ? "Closed" : "Open");
  }, [lecture.attendanceExpiresAt]);

  // Handle audio ended
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleEnded = () => {
      setIsAudioPlaying(false);
      onAssessmentPrompt();
    };
    audio.addEventListener("ended", handleEnded);
    return () => audio.removeEventListener("ended", handleEnded);
  }, []);

  // Toggle Live Companion - pause/resume audio
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (showLiveCompanionToggle && !audio.paused) {
      audio.pause();
      setIsAudioPlaying(false);
    } else if (!showLiveCompanionToggle && audio.paused) {
      audio.play();
      setIsAudioPlaying(true);
    }
  }, [showLiveCompanionToggle]);

  // Track listened progress from audio currentTime
  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setListenedProgress(Math.round(audio.currentTime * 100));
  }, []);

  // Seek blocking: prevent forward scrubbing past listened progress
  const handleSeek = useCallback((targetTime: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const currentTime = audio.currentTime;
    // Allow rewind, block forward seek beyond current + 2s buffer
    if (targetTime > currentTime + 2) {
      audio.currentTime = currentTime;
      return;
    }
    audio.currentTime = targetTime;
  }, []);

  // PDF scroll to end detection
  const handlePdfScroll = useCallback(() => {
    const el = pdfRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 50) {
      setShowEndButton(true);
    }
  }, []);

  const canAttend = attendanceStatus === "Open" && lecture.status !== "Complete";

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 max-w-full h-full">
      <div className="bg-white w-full max-w-full max-h-full rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-800">{lecture.title}</h2>
            <p className="text-sm text-gray-500">
              {attendanceStatus === "Closed" ? "Attendance Closed (1 week elapsed)" : "Attendance Open"}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close lecture">
            ✕
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* PDF Viewer (when PDF exists) */}
          {lecture.pdfFileName && (
            <div ref={pdfRef} className="w-full overflow-auto h-full" onScroll={handlePdfScroll}>
              <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                PDF: {lecture.pdfFileName}
              </div>
              {showEndButton && (
                <div className="absolute bottom-6 left-6 right-6 bg-white px-6 py-3 rounded-lg shadow-lg text-center z-10">
                  <button
                    onClick={onAssessmentPrompt}
                    className="bg-blue-600 text-white px-6 py-3 rounded text-lg font-medium hover:bg-blue-700"
                  >
                    End of PDF reached — Assessment
                  </button>
                </div>
              )}
            </div>
          )}

          {/* No PDF visual state */}
          {!lecture.pdfFileName && (
            <div className="w-full h-full flex flex-col items-center justify-center text-center text-gray-500">
              <p className="text-lg mb-2">No PDF slides uploaded</p>
              <p className="text-sm">Audio-only mode active</p>
            </div>
          )}
        </div>

        {/* Audio Player Bar */}
        <div className="w-full bg-gray-50 border-t border-gray-200 shrink-0">
          {lecture.audioFileName ? (
            <>
              <audio
                ref={audioRef}
                controls
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={(e) => {
                  const audio = e.currentTarget;
                  setAudioDuration(audio.duration || 0);
                }}
                className="w-full"
              />
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-blue-600 rounded-full transition-transform duration-300"
                  style={{ width: `${Math.min(100, (listenedProgress / Math.max(audioDuration, 1)))}%` }}
                  onClick={(e) => {
                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    const clickX = e.clientX - rect.left;
                    const percent = clickX / rect.width;
                    const duration = audioRef.current?.duration || 0;
                    const targetTime = percent * duration;
                    handleSeek(targetTime);
                  }}
                />
              </div>
              <div className="text-xs text-gray-500 text-right px-4 mt-1">
                {Math.floor(listenedProgress / 60)}:{String(Math.floor(listenedProgress % 60)).padStart(2, "0")}
                /
                {Math.floor(audioDuration / 60)}:{String(Math.floor(audioDuration % 60)).padStart(2, "0")}
              </div>
            </>
          ) : null}
        </div>

        {/* Bottom controls */}
        <div className="border-t border-gray-200 p-6 flex justify-between items-center shrink-0">
          {!canAttend ? (
            <div className="text-sm text-gray-500">
              Attendance expired. Lecture marked complete.
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={() => setShowLiveCompanionToggle(true)}
                className="flex-1 bg-purple-600 text-white px-3 py-2 rounded text-sm hover:bg-purple-700"
                aria-label="Open Live Companion"
              >
                Live Companion
              </button>
              <button
                onClick={onAssessmentPrompt}
                disabled={!isAudioPlaying && !showEndButton}
                className="flex-1 bg-blue-600 text-white px-3 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
                aria-label="Open Assessment"
              >
                {isAudioPlaying ? "Assessment" : showEndButton ? "End" : "Ready"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
