import { useState, useEffect } from "react";
import { useLectureStore } from "./stores/lectureStore";
import { databaseService } from "./services/databaseService";
import GlobalSettings from "./components/GlobalSettings";
import CourseVault from "./components/CourseVault";
import AttendClass from "./components/AttendClass";
import PostLectureModal from "./components/PostLectureModal";
import Assessment from "./components/Assessment";
import { LectureMetadata } from "./types";

export default function App() {
  const {
    lectures,
    updateLecture,
  } = useLectureStore();

  const [activeLectureId, setActiveLectureId] = useState<string | null>(null);
  const [showLiveCompanion, setShowLiveCompanion] = useState(false);
  const [showPostLectureModal, setShowPostLectureModal] = useState(false);
  const [showAssessment, setShowAssessment] = useState(false);
  const [lectureForModal, setLectureForModal] = useState<LectureMetadata | null>(null);
  const [lectureForAssessment, setLectureForAssessment] = useState<LectureMetadata | null>(null);
  const [initStatus, setInitStatus] = useState<string>("ready");
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setInitStatus("initializing");
      try {
        await databaseService.init();
        if (!cancelled) setInitStatus("ready");
      } catch (err: any) {
        if (!cancelled) {
          setInitError(`IndexedDB initialization failed: ${err.message}. localStorage fallback active.`);
          setInitStatus("error");
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleOpenLive = (lectureId: string) => {
    const lecture = lectures[lectureId];
    if (!lecture) return;
    setActiveLectureId(lectureId);
    setShowLiveCompanion(true);
  };

  const handleCloseLive = () => {
    setShowLiveCompanion(false);
    setActiveLectureId(null);
  };

  const handleDoAssessmentNow = () => {
    setShowPostLectureModal(false);
    if (lectureForModal) {
      setLectureForAssessment(lectureForModal);
      setShowAssessment(true);
    }
  };

  const handleDoLater = () => {
    if (lectureForModal) {
      updateLecture(lectureForModal.lectureId, {
        doLater: true,
      });
    }
    setShowPostLectureModal(false);
    setLectureForModal(null);
  };

  const handlePostLectureClose = () => {
    setShowPostLectureModal(false);
    setLectureForModal(null);
  };

  const handleAssessmentClose = () => {
    setShowAssessment(false);
    setLectureForAssessment(null);
  };

  const doLaterCount = Object.values(lectures).filter(
    (l) => l.status === "Half" && l.doLater
  ).length;
  const activeLecture = activeLectureId ? lectures[activeLectureId] : null;

  return (
    <div className="min-h-screen bg-gray-100 p-2 md:p-4 max-w-5xl mx-auto">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Comprehension-as-Attendance</h1>
          <p className="text-sm text-gray-500">V1 Prototype — Local-first AI attendance via comprehension</p>
        </div>
        <div className="text-xs font-mono text-gray-400">
          {initStatus === "ready" ? "IndexedDB: ready" : initStatus === "error" ? "IndexedDB: error" : "IndexedDB: loading…"}
        </div>
      </header>

      {initError && (
        <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700 mb-4">
          {initError}
        </div>
      )}

      <GlobalSettings />

      <CourseVault onOpenLecture={handleOpenLive} />

      {showLiveCompanion && activeLecture && (
        <AttendClass
          lecture={activeLecture}
          onClose={handleCloseLive}
          onAssessmentPrompt={() => setShowAssessment(true)}
        />
      )}

      {showPostLectureModal && lectureForModal && (
        <PostLectureModal
          doLaterCount={doLaterCount}
          onDoAssessmentNow={handleDoAssessmentNow}
          onDoLater={handleDoLater}
          onClose={handlePostLectureClose}
        />
      )}

      {showAssessment && lectureForAssessment && (
        <Assessment
          lecture={lectureForAssessment}
          onClose={handleAssessmentClose}
        />
      )}

      <footer className="mt-8 text-xs text-gray-400">
        Rules: Pending → Half (first message / timer end) → Complete (Mark Lecture Complete)• Rule of 3: max 3 "Do Later" lectures• Zero-grade quiz feedback
      </footer>
    </div>
  );
}
