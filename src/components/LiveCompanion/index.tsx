import { useState, useEffect, useRef } from "react";
import { useLectureStore } from "../../stores/lectureStore";
import { useAppStore } from "../../stores/appStore";
import { aiProviderService } from "../../services/aiProviderService";
import { creativeAIService } from "../../services/creativeAIService";
import { judgeService } from "../../services/judgeService";
import { verifyAnswerAgainstLecture } from "../../services/verificationService";
import { databaseService } from "../../services/databaseService";
import { useCountdown } from "../../hooks/useCountdown";
import { LectureMetadata, ChatMessage } from "../../types";
import { generateId } from "../../lib/utils";

interface LiveCompanionProps {
  lecture: LectureMetadata | null;
  onClose: () => void;
  onAutoFinish: () => void;
}

export default function LiveCompanion({ lecture, onClose, onAutoFinish }: LiveCompanionProps) {
  const { geminiApiKey } = useAppStore();
  const { updateLecture } = useLectureStore();

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(lecture?.chatHistory || []);
  const [userMessage, setUserMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showFileInputs, setShowFileInputs] = useState(true);

  const { formattedTime, isActive, startCountdown, pauseCountdown } = useCountdown(
    lecture?.scheduledMinutes || 1,
    handleTimerComplete
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory]);

  useEffect(() => {
    if (lecture && lecture.status === "Pending") {
      startCountdown();
    }
  }, [lecture, startCountdown]);

  async function handleTimerComplete() {
    if (lecture) {
      updateLecture(lecture.lectureId, {
        status: "Half",
        halfAt: new Date().toISOString(),
        chatHistory,
        lastSynced: new Date().toISOString(),
      });
      onAutoFinish();
    }
  }

  async function handleSendMessage() {
    if (!userMessage.trim() || isSending || !lecture) return;
    if (!geminiApiKey.trim()) {
      setFileError("Gemini API key not configured");
      return;
    }

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: userMessage.trim(),
      timestamp: new Date().toISOString(),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setIsSending(true);
    setFileError(null);

    try {
      const lower = userMessage.toLowerCase();
      if (lower.includes("explain") || lower.includes("analogy")) {
        // Creative AI: generate analogy-based explanation
        const result = await creativeAIService.generateExplanation({
          lecture: { title: lecture.title },
          context: { graspedConcepts: [], frictionTriggers: [], effectiveAnalogies: [] },
          tone: "warm",
        });
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: `💡 Creative explanation:\n${result.explanation}\n\nAnalogies: ${result.analogies.join(", ")}`,
          timestamp: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, assistantMsg]);
      } else if (lower.includes("judge")) {
        // Judge AI: evaluate answer with conceptual feedback
        const result = await judgeService.evaluate({
          lectureTitle: lecture.title,
          question: userMessage,
          userAnswer: userMessage,
          context: { graspedConcepts: [], frictionTriggers: [] },
        });
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: `🎯 Judge:\n${result.feedback}\n\n${result.suggestedReview.length > 0 ? "Suggested review: " + result.suggestedReview.join(", ") : ""}`,
          timestamp: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, assistantMsg]);
      } else if (lower.includes("verify") || lower.includes("check")) {
        // Deterministic verification against handcuffed facts
        const result = await verifyAnswerAgainstLecture(
          lecture.lectureId,
          lecture.title,
          1, // pageNumber - would come from actual PDF text extraction
          userMessage,
          userMessage
        );
        const summary = result.claims.length > 0
          ? `Supported by ${result.claims.length} claim(s)`
          : "No supporting claims found.";
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: `✅ Verification: ${summary}`,
          timestamp: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, assistantMsg]);
      } else {
        // Universal AI provider service (OpenRouter/Gemini/Groq/OpenAI)
        const response = await aiProviderService.generateContent({
          messages: [{ role: "user", content: userMessage }],
        });
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: response.content || "No response",
          timestamp: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, assistantMsg]);
      }
    } catch (err: any) {
      const errMsg = err?.message || "Failed to get AI response";
      setFileError(errMsg);
      setChatHistory((prev) => [
        ...prev,
        { id: generateId(), role: "assistant", content: `Error: ${errMsg}`, timestamp: new Date().toISOString() },
      ]);
    } finally {
      setIsSending(false);
      setUserMessage("");
    }
  }

  async function handleFileUpload(type: "pdf" | "audio", file: File) {
    if (!lecture) return;
    try {
      setFileError(null);
      await databaseService.storeFile(lecture.lectureId, type, file);
      if (type === "pdf") {
        setPdfFile(file);
        updateLecture(lecture.lectureId, { pdfFileName: file.name });
      } else {
        setAudioFile(file);
        updateLecture(lecture.lectureId, { audioFileName: file.name });
      }
    } catch (err: any) {
      setFileError(`Upload failed: ${err.message}`);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }

  if (!lecture) return null;

  const statusColors = {
    Pending: "bg-gray-100 text-gray-700",
    Half: "bg-yellow-100 text-yellow-700",
    Complete: "bg-green-100 text-green-700",
  } as const;

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6 space-y-4 h-[600px] flex flex-col">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-lg font-semibold">{lecture.title}</h3>
          <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
            <span className={`px-2 py-1 rounded ${statusColors[lecture.status]}`}>
              {lecture.status}
            </span>
            <span className="font-mono text-lg">{formattedTime}</span>
            <button
              onClick={isActive ? pauseCountdown : startCountdown}
              className="text-blue-600 hover:underline text-xs"
            >
              {isActive ? "Pause" : "Resume"}
            </button>
          </div>
        </div>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
      </div>

      {showFileInputs && (
        <div className="border border-gray-200 rounded p-3 space-y-2">
          <h4 className="text-sm font-medium">Ingestion Zone</h4>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-gray-600 mb-1">PDF / Text File</label>
              <input
                type="file"
                accept=".pdf,.txt"
                onChange={(e) => e.target.files?.[0] && handleFileUpload("pdf", e.target.files[0])}
                className="w-full text-sm border rounded p-1"
              />
              {pdfFile && <p className="text-xs text-green-600 mt-1">✓ {pdfFile.name}</p>}
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Master Audio File</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => e.target.files?.[0] && handleFileUpload("audio", e.target.files[0])}
                className="w-full text-sm border rounded p-1"
              />
              {audioFile && <p className="text-xs text-green-600 mt-1">✓ {audioFile.name}</p>}
            </div>
          </div>
          <button
            onClick={() => setShowFileInputs(false)}
            className="text-xs text-blue-600 hover:underline"
          >
            Hide upload zone
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto border border-gray-200 rounded p-3 space-y-3">
        {chatHistory.length === 0 && (
          <p className="text-sm text-gray-400 text-center mt-8">
            Start chatting with your AI companion. First message begins the lecture timer.
          </p>
        )}
        {chatHistory.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] px-3 py-2 rounded-lg text-sm ${
                msg.role === "user"
                  ? "bg-blue-100 text-blue-900 rounded-br-none"
                  : "bg-gray-100 text-gray-900 rounded-bl-none"
              }`}
            >
              {msg.content}
              <div className="text-xs opacity-60 mt-1 text-right">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {fileError && (
        <div className="bg-red-50 border border-red-200 rounded p-2 text-sm text-red-700">
          {fileError}
        </div>
      )}

      <div className="flex gap-2">
        <textarea
          value={userMessage}
          onChange={(e) => setUserMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your message... (Enter to send, Shift+Enter for newline)"
          className="flex-1 border border-gray-300 rounded p-2 text-sm resize-none h-20"
          disabled={isSending}
        />
        <button
          onClick={handleSendMessage}
          disabled={!userMessage.trim() || isSending}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50 self-end"
        >
          {isSending ? "Sending..." : "Send"}
        </button>
      </div>
    </div>
  );
}

