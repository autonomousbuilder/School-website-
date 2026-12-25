import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { databaseService } from "../../services/databaseService";
import { aiProviderService } from "../../services/aiProviderService";
import { loadSavedAIConfig } from "../../lib/aiKeyConfig";
import { LectureMetadata, ChatMessage } from "../../types";
import { generateId } from "../../lib/utils";
import { useAudioOverlayState } from "../../hooks/useAudioOverlayState";
import { useSlideViewport } from "../../hooks/useSlideViewport";
import AICompanion from "./AICompanion";
import NotePad from "./NotePad";

interface AttendLectureProps {
  lecture: LectureMetadata;
  onClose: () => void;
  onAutoFinish: () => void;
}

interface SlideContent {
  pageNumber: number;
  text: string;
}

export default function AttendLecture({
  lecture,
  onClose,
  onAutoFinish,
}: AttendLectureProps) {

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { wasPlayingBeforeOverlay, setWasPlayingBeforeOverlay } =
    useAudioOverlayState();

  const [showNotePad, setShowNotePad] = useState(false);
  const [showAICompanion, setShowAICompanion] = useState(false);

  const [aiConfig, setAiConfig] = useState<{
    provider: string;
    apiKey: string;
    modelId: string;
    brainText: string;
  } | null>(null);

  const [slides, setSlides] = useState<SlideContent[]>([]);
  const [totalSlides, setTotalSlides] = useState(1);
  const { currentSlide, goNext, goPrev } = useSlideViewport(totalSlides);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [userMessage, setUserMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  useEffect(() => {
    const saved = loadSavedAIConfig();
    if (saved) {
      setAiConfig({
        provider: saved.provider,
        apiKey: saved.apiKey,
        modelId: saved.modelId,
        brainText: saved.brainText ?? "",
      });
      aiProviderService.configure(
        { provider: saved.provider as any, apiKey: saved.apiKey, modelId: saved.modelId },
        saved.brainText ?? ""
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (lecture.pdfFileName) {
        try {
          const storedPdf = await databaseService.getFile(lecture.lectureId, "pdf");
          if (storedPdf && storedPdf.fileData) {
            const binary = atob(storedPdf.fileData);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const pdfjs = await import("pdfjs-dist");
            const loadingTask = pdfjs.getDocument({ data: bytes.buffer });
            const pdf = await loadingTask.promise;
            setTotalSlides(pdf.numPages);
            const slideContents: SlideContent[] = [];
            for (let i = 1; i <= pdf.numPages; i++) {
              try {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const text = textContent.items
                  .map((item: any) => item.str)
                  .join(" ");
                slideContents.push({ pageNumber: i, text });
              } catch (err) {
                slideContents.push({ pageNumber: i, text: "" });
              }
            }
            if (!cancelled) setSlides(slideContents);
          }
        } catch (err) {
          console.error("Failed to load PDF:", err);
        }
      }

      if (lecture.audioFileName) {
        try {
          const storedAudio = await databaseService.getFile(lecture.lectureId, "audio");
          if (storedAudio && storedAudio.fileData) {
            const binary = atob(storedAudio.fileData);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: storedAudio.mimeType });
            const url = URL.createObjectURL(blob);
            if (audioRef.current && !cancelled) {
              audioRef.current.src = url;
            }
          }
        } catch (err) {
          console.error("Failed to load audio:", err);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [lecture.lectureId, lecture.pdfFileName, lecture.audioFileName]);

  const openNotePad = useCallback(() => {
    setShowNotePad(true);
    setShowAICompanion(false);
    setWasPlayingBeforeOverlay(audioRef.current?.paused === false);
    audioRef.current?.pause();
  }, []);

  const openAICompanion = useCallback(() => {
    setShowAICompanion(true);
    setShowNotePad(false);
    setWasPlayingBeforeOverlay(audioRef.current?.paused === false);
    audioRef.current?.pause();
  }, []);

  const closeNotePad = useCallback(() => {
    setShowNotePad(false);
    if (wasPlayingBeforeOverlay && audioRef.current && !audioRef.current.ended) {
      audioRef.current.play().catch(() => {});
    }
    setWasPlayingBeforeOverlay(false);
  }, [wasPlayingBeforeOverlay]);

  const closeAICompanion = useCallback(() => {
    setShowAICompanion(false);
    if (wasPlayingBeforeOverlay && audioRef.current && !audioRef.current.ended) {
      audioRef.current.play().catch(() => {});
    }
    setWasPlayingBeforeOverlay(false);
  }, [wasPlayingBeforeOverlay]);

  const handleAudioEnded = useCallback(() => {
    onAutoFinish();
  }, [onAutoFinish]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`lectureNotes-${lecture.lectureId}`);
      if (saved !== null) setNoteText(saved);
    } catch {}
  }, [lecture.lectureId]);

  useEffect(() => {
    if (!lecture.lectureId) return;
    try {
      localStorage.setItem(`lectureNotes-${lecture.lectureId}`, noteText);
    } catch {}
  }, [noteText, lecture.lectureId]);

  const handleSendMessage = useCallback(async () => {
    if (!userMessage.trim() || isSending || !aiConfig) return;

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: userMessage.trim(),
      timestamp: new Date().toISOString(),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setUserMessage("");
    setIsSending(true);
    setChatError(null);

    try {
      const currentSlideText = slides[currentSlide]?.text ?? "";
      const contextPrompt = `Lecture: ${lecture.title}\nCurrent slide (${currentSlide + 1} of ${totalSlides}):\n${currentSlideText}\n\nUser question: ${userMessage.trim()}`;

      const response = await aiProviderService.generateContent({
        messages: [{ role: "user", content: contextPrompt }],
        temperature: 0.7,
      });

      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: response.content || "No response",
        timestamp: new Date().toISOString(),
      };

      setChatHistory((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errMsg = err?.message || "Failed to get AI response";
      setChatError(errMsg);
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: `Error: ${errMsg}`,
        timestamp: new Date().toISOString(),
      };
      setChatHistory((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  }, [userMessage, isSending, aiConfig, lecture.title, currentSlide, totalSlides, slides]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const hasAudio = !!lecture.audioFileName;
  const isPlaying = audioRef.current ? !audioRef.current.paused : false;

  // ── Layer 1: Top Bar ──────────────────────────────────────────
  const topBar = (
    <div className="h-14 shrink-0 border-b border-hairline flex items-center justify-between px-4">
      <button
        onClick={onClose}
        className="w-11 h-11 min-w-[44px] h-11 flex items-center justify-center rounded-full border border-hairline hover:bg-slate-100"
        aria-label="Back to vault"
      >
        ←
      </button>
      <div className="flex flex-col items-center text-center">
        <h1 className="font-bona-nova text-lg text-ink truncate max-w-[200px]">{lecture.title}</h1>
        <p className="font-lato text-xs text-slate-600 tabular-nums">{currentSlide + 1} of {totalSlides}</p>
      </div>
      <button
        onClick={onClose}
        className="w-11 h-11 min-w-[44px] h-11 flex items-center justify-center rounded-full border border-hairline hover:bg-slate-100"
        aria-label="Menu"
      >
        ⋮
      </button>
    </div>
  );

  // ── Layer 2: Scrollable Lecture Viewport ──────────────────────
  const slideViewport = (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 touch-none">
      {slides.length > 0 ? (
        <div className="font-bona-nova text-2xl text-ink text-center py-8">
          {slides[currentSlide]?.text}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-slate-500 font-lato">
          {lecture.pdfFileName ? (
            <p>Loading PDF slides…</p>
          ) : lecture.audioFileName ? (
            <>
              <p>Audio-only mode</p>
              <p className="text-xs mt-2">Tap play to listen</p>
            </>
          ) : (
            <p>No content available for this lecture</p>
          )}
        </div>
      )}
    </div>
  );

  // ── Layer 3: Bottom Control Dock ──────────────────────────────
  const controlDock = (
    <div className="shrink-0 border-t border-hairline px-3 py-3.5 bg-canvas-white flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5">
        {hasAudio ? (
          <>
            <button
              onClick={() => {
                if (!audioRef.current) return;
                const newTime = Math.max(0, audioRef.current.currentTime - 10);
                audioRef.current.currentTime = newTime;
              }}
              className="w-11 h-11 min-w-[44px] h-11 rounded-full border border-hairline flex items-center justify-center font-mono text-lg"
              aria-label="Step back 10s"
            >
              {"<"}
            </button>
            <button
              onClick={() => {
                if (!audioRef.current) return;
                if (audioRef.current.paused) {
                  audioRef.current.play();
                } else {
                  audioRef.current.pause();
                }
              }}
              className="flex-1 h-11 min-w-[44px] bg-deep-red border-none rounded-full flex items-center justify-center font-mono text-lg text-white"
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? "||" : "▶"}
            </button>
            <button
              onClick={() => {
                if (!audioRef.current) return;
                const newTime = audioRef.current.currentTime + 10;
                audioRef.current.currentTime = newTime;
              }}
              className="w-11 h-11 min-w-[44px] h-11 rounded-full border border-hairline flex items-center justify-center font-mono text-lg"
              aria-label="Step forward 10s"
            >
              {">"}
            </button>
          </>
        ) : null}
        <button
          onClick={openNotePad}
          className="w-11 h-11 min-w-[44px] h-11 rounded-full border border-hairline flex items-center justify-center font-mono text-lg hover:bg-slate-100"
          aria-label="Note Pad"
        >
          📝
        </button>
        <button
          onClick={openAICompanion}
          className="w-11 h-11 min-w-[44px] h-11 rounded-full bg-ink border-none flex items-center justify-center text-white font-mono text-lg hover:bg-violet-700"
          aria-label="AI Companion"
        >
          ✨
        </button>
        {totalSlides > 1 ? (
          <>
            <button
              onClick={goPrev}
              className="w-11 h-11 min-w-[44px] h-11 rounded-full border border-hairline flex items-center justify-center font-mono text-lg hover:bg-slate-100"
              aria-label="Previous slide"
            >
              ←
            </button>
            <button
              onClick={goNext}
              className="w-11 h-11 min-w-[44px] h-11 rounded-full border border-hairline flex items-center justify-center font-mono text-lg hover:bg-slate-100"
              aria-label="Next slide"
            >
              →
            </button>
          </>
        ) : null}
      </div>
    </div>
  );

  // ── Layer 4: Floating Overlays ────────────────────────────────
  const overlays = (
    <>
      {showNotePad && (
        <NotePad
          noteText={noteText}
          setNoteText={setNoteText}
          onClose={closeNotePad}
        />
      )}
      {showAICompanion && (
        <AICompanion
          lecture={lecture}
          chatHistory={chatHistory}
          userMessage={userMessage}
          setUserMessage={setUserMessage}
          isSending={isSending}
          chatError={chatError}
          handleSendMessage={handleSendMessage}
          handleKeyDown={handleKeyDown}
          onClose={closeAICompanion}
        />
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 w-screen h-dvh bg-canvas-white flex flex-col overflow-hidden">
      <audio ref={audioRef} onEnded={handleAudioEnded} style={{ display: "none" }} />
      {topBar}
      {slideViewport}
      {controlDock}
      {overlays}
    </div>
  );
}

AttendLecture.displayName = "AttendLecture";
