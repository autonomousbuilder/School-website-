import { create } from "zustand";
import { Course, LectureMetadata } from "../types";

export interface LectureState {
  courses: Course[];
  lectures: Record<string, LectureMetadata>;
  activeLectureId: string | null;
  addCourse: (course: Course) => void;
  removeCourse: (courseId: string) => void;
  addLecture: (lecture: LectureMetadata) => void;
  updateLecture: (lectureId: string, partial: Partial<LectureMetadata>) => void;
  removeLecture: (lectureId: string) => void;
  setActiveLecture: (id: string | null) => void;
  getDoLaterCount: () => number;
  getLecturesByCourse: (courseId: string) => LectureMetadata[];
  migrateLecture: (lecture: LectureMetadata) => LectureMetadata;
}

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const useLectureStore = create<LectureState>((set, get) => ({
  courses: [],
  lectures: {},
  activeLectureId: null,

  addCourse: (course) =>
    set((state) => ({ courses: [...state.courses, course] })),

  removeCourse: (courseId) =>
    set((state) => ({
      courses: state.courses.filter((c) => c.id !== courseId),
      lectures: Object.fromEntries(
        Object.entries(state.lectures).filter(
          ([, l]) => l.courseId !== courseId
        )
      ),
    })),

  addLecture: (lecture) => {
    const migrated = get().migrateLecture(lecture);
    set((state) => ({
      lectures: { ...state.lectures, [migrated.lectureId]: migrated },
      courses: state.courses.map((c) =>
        c.id === lecture.courseId
          ? { ...c, lectureIds: [...c.lectureIds, migrated.lectureId] }
          : c
      ),
    }));
  },

  updateLecture: (lectureId, partial) =>
    set((state) => {
      const existing = state.lectures[lectureId];
      const merged = { ...existing, ...partial };
      const migrated = get().migrateLecture(merged);
      return {
        lectures: {
          ...state.lectures,
          [lectureId]: migrated,
        },
      };
    }),

  removeLecture: (lectureId) => {
    const { [lectureId]: removed, ...remainingLectures } = get().lectures;
    return {
      lectures: remainingLectures,
      courses: get().courses.map((c: Course) =>
        c.id === removed?.courseId
          ? { ...c, lectureIds: c.lectureIds.filter((id: string) => id !== lectureId) }
          : c
      ),
    };
  },

  setActiveLecture: (id) => set({ activeLectureId: id }),

  getDoLaterCount: () =>
    Object.values(get().lectures).filter(
      (l) => l.status === "Half" && l.doLater
    ).length,

  getLecturesByCourse: (courseId) =>
    Object.values(get().lectures).filter((l) => l.courseId === courseId),

  migrateLecture: (lecture: LectureMetadata): LectureMetadata => {
    const expiresAt =
      lecture.attendanceExpiresAt ||
      new Date(
        new Date(lecture.createdAt).getTime() + WEEK_MS
      ).toISOString();
    return {
      ...lecture,
      attendanceExpiresAt: expiresAt,
      handcuffedExtractionStatus:
        lecture.handcuffedExtractionStatus ??
        (lecture.pdfFileName ? "pending" : undefined),
      listenedProgressSeconds: lecture.listenedProgressSeconds ?? 0,
      audioDurationSeconds: lecture.audioDurationSeconds ?? 0,
    };
  },
}));
