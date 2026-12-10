import { useState } from "react";
import { useLectureStore, WEEK_MS } from "../../stores/lectureStore";
import LectureCard from "../LectureCard";
import { databaseService } from "../../services/databaseService";
import { aiProviderService } from "../../services/aiProviderService";
import { DEFAULT_HANDCUFFED_PROMPT } from "../../services/handcuffedExtractor";
import { HandcuffedPageFacts } from "../../types";

interface CourseVaultProps {
  onOpenLecture: (lectureId: string) => void;
}

export default function CourseVault({ onOpenLecture }: CourseVaultProps) {
  const {
    courses,
    lectures,
    addCourse,
    addLecture,
    removeLecture,
    removeCourse,
    getDoLaterCount,
  } = useLectureStore();

  const [newCourseName, setNewCourseName] = useState("");
  const [newLectureTitle, setNewLectureTitle] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newPdf, setNewPdf] = useState<File | null>(null);
  const [newAudio, setNewAudio] = useState<File | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleAddCourse = () => {
    if (!newCourseName.trim()) {
      setError("Course name is required");
      return;
    }
    setError(null);
    const courseId = `${Date.now()}-course`;
    addCourse({
      id: courseId,
      name: newCourseName.trim(),
      createdAt: new Date().toISOString(),
      lectureIds: [],
    });
    setNewCourseName("");
    setSelectedCourseId(courseId);
  };

  const handleAddLecture = async () => {
    if (!selectedCourseId) {
      setError("Please select a course first");
      return;
    }
    if (!newLectureTitle.trim()) {
      setError("Lecture title is required");
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const lectureId = `${Date.now()}-lecture`;
      const createdAt = new Date().toISOString();
      const attendanceExpiresAt = new Date(Date.now() + WEEK_MS).toISOString();

      // Store files first
      if (newPdf) {
        await databaseService.storeFile(lectureId, "pdf", newPdf);
      }
      if (newAudio) {
        await databaseService.storeFile(lectureId, "audio", newAudio);
      }

      addLecture({
        lectureId,
        courseId: selectedCourseId,
        title: newLectureTitle.trim(),
        scheduledMinutes: 0,
        status: "Pending",
        createdAt,
        attendanceExpiresAt,
        doLater: false,
        lastSynced: createdAt,
        pdfFileName: newPdf?.name,
        audioFileName: newAudio?.name,
        handcuffedExtractionStatus: newPdf ? "pending" : undefined,
      });

      // Background Handcuffed extraction per PDF page (non-blocking)
      if (newPdf) {
        startBackgroundExtraction(lectureId, newPdf);
      }

      setNewLectureTitle("");
      setNewPdf(null);
      setNewAudio(null);
    } catch (err: any) {
      setError(`Failed to create lecture: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setNewPdf(e.target.files[0]);
  };
  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setNewAudio(e.target.files[0]);
  };

  // Non-blocking background extraction per PDF page (does not block early questions)
  async function startBackgroundExtraction(lectureId: string, pdfFile: File) {
    try {
      const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
      GlobalWorkerOptions.workerSrc = "/node_modules/pdfjs-dist/build/pdf.worker.min.mjs";
      void getDocument; // suppress unused warning

      const arrayBuffer = await pdfFile.arrayBuffer();
      const loadingTask = getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const pageCount = pdf.numPages;

      const lectureStore = useLectureStore.getState();
      const lecture = lectureStore.lectures[lectureId];
      if (lecture) {
        lectureStore.updateLecture(lectureId, {
          pdfPageCount: pageCount,
          handcuffedExtractionStatus: "in_progress",
        });
      }

      for (let i = 1; i <= pageCount; i++) {
        try {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(" ");

          if (!pageText.trim()) continue;

          const response = await aiProviderService.generateContent({
            messages: [
              {
                role: "user",
                content: `${DEFAULT_HANDCUFFED_PROMPT}\n\n--- PAGE ${i} ---\n${pageText}\n--- END PAGE ${i} ---\n`,
              },
            ],
            temperature: 0,
            responseMimeType: "application/json",
          });

          const parsed = JSON.parse(response.content);
          const pageFacts: HandcuffedPageFacts = {
            pageNumber: i,
            claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
            definitions: Array.isArray(parsed?.definitions) ? parsed.definitions : [],
            causalityRules: Array.isArray(parsed?.causalityRules) ? parsed.causalityRules : [],
            extractedAt: new Date().toISOString(),
          };

          await databaseService.storeHandcuffedFacts(lectureId, i, pageFacts);

          const currentLecture = lectureStore.lectures[lectureId];
          if (currentLecture) {
            lectureStore.updateLecture(lectureId, {
              handcuffedFacts: {
                ...currentLecture.handcuffedFacts,
                [i]: pageFacts,
              },
            });
          }
        } catch (pageErr) {
          console.error(`Failed to extract page ${i}:`, pageErr);
        }
      }

      lectureStore.updateLecture(lectureId, {
        handcuffedExtractionStatus: "complete",
      });
    } catch (err: any) {
      console.error("PDF extraction failed:", err);
      const lectureStore = useLectureStore.getState();
      lectureStore.updateLecture(lectureId, {
        handcuffedExtractionStatus: "failed",
      });
    }
  }

  const doLaterCount = getDoLaterCount();
  const backlogFull = doLaterCount >= 3;

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6 space-y-4">
      <h2 className="text-lg font-semibold">Course & Lecture Vault</h2>

      <div className="border border-gray-200 rounded p-3">
        <h3 className="text-sm font-medium mb-2">New Course</h3>
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={newCourseName}
            onChange={(e) => setNewCourseName(e.target.value)}
            placeholder="Course name"
            className="flex-1 border rounded px-2 py-2 text-sm"
          />
          <button
            onClick={handleAddCourse}
            className="bg-blue-600 text-white px-3 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
            disabled={!newCourseName.trim()}
          >
            Add Course
          </button>
        </div>
        {error && <p className="text-red-500 text-xs mb-2">{error}</p>}
      </div>

      <div className="space-y-2">
        {courses.length === 0 && (
          <p className="text-sm text-gray-500 italic">No courses yet. Add one above.</p>
        )}
        {courses.map((course) => {
          const courseLectures = Object.values(lectures).filter(
            (l) => l.courseId === course.id
          );
          return (
            <div key={course.id} className="border border-gray-200 rounded p-3 mb-2">
              <div className="flex items-center justify-between mb-3">
                <span className="font-medium">{course.name}</span>
                <button
                  onClick={() => removeCourse(course.id)}
                  className="text-red-500 text-xs hover:underline"
                >
                  Delete Course
                </button>
              </div>

              <div className="border border-gray-100 rounded p-2 mb-3 space-y-2">
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={newLectureTitle}
                    onChange={(e) => setNewLectureTitle(e.target.value)}
                    placeholder="Lecture title"
                    className="flex-1 border rounded px-2 py-1 text-sm"
                  />
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handlePdfChange}
                    className="border rounded px-2 py-1 text-xs"
                  />
                  {newPdf && (
                    <span className="text-xs text-green-600 mt-1 flex-1">PDF: {newPdf.name}</span>
                  )}
                </div>
                <div className="flex gap-2 mb-2">
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioChange}
                    className="border rounded px-2 py-1 text-xs"
                  />
                  {newAudio && (
                    <span className="text-xs text-green-600 mt-1 flex-1">Audio: {newAudio.name}</span>
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  Upload optional PDF slides and/or audio. Attendance is open for 7 days.
                </div>
                <button
                  onClick={handleAddLecture}
                  disabled={!newLectureTitle.trim() || isCreating}
                  className="w-full bg-green-600 text-white px-3 py-2 rounded text-sm hover:bg-green-700 disabled:opacity-50"
                >
                  {isCreating ? "Creating…" : "Add Lecture"}
                </button>
              </div>

              <h4 className="text-xs font-bold text-gray-600 uppercase mb-1">
                Lectures ({courseLectures.length})
              </h4>
              <div className="space-y-2">
                {courseLectures.length === 0 && (
                  <p className="text-xs text-gray-400 italic">No lectures yet.</p>
                )}
                {courseLectures.map((lecture) => (
                  <LectureCard
                    key={lecture.lectureId}
                    lecture={lecture}
                    onRemove={() => removeLecture(lecture.lectureId)}
                    onOpen={() => onOpenLecture(lecture.lectureId)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {backlogFull && (
        <div className="bg-red-50 border border-red-100 rounded p-3 text-sm text-red-700 mb-4">
          Rule of 3 hard cap reached ({doLaterCount}/3). Complete an assessment before setting more lectures to "Do Later."
        </div>
      )}
    </div>
  );
}
