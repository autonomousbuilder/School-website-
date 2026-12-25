import { useEffect, useRef } from "react";
import { LectureMetadata, ChatMessage } from "../../types";

interface AICompanionProps {
  lecture: LectureMetadata;
  chatHistory: ChatMessage[];
  userMessage: string;
  setUserMessage: (message: string) => void;
  isSending: boolean;
  chatError: string | null;
  handleSendMessage: () => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  onClose: () => void;
}

export default function AICompanion({
  lecture,
  chatHistory,
  userMessage,
  setUserMessage,
  isSending,
  chatError,
  handleSendMessage,
  handleKeyDown,
  onClose,
}: AICompanionProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // audioStatus available for future slide status display

  return (
    <div className="absolute left-3 right-3 bottom-20 z-20 rounded-lg border border-hairline shadow-lg bg-canvas-white flex flex-col max-h-60vh">
      {/* Overlay Header */}
      <div className="h-12 flex items-center justify-between px-4 border-b border-hairline">
        <span className="font-semibold text-sm text-ink font-lato">
          AI Companion ({lecture.title})
        </span>
        <button
          onClick={onClose}
          className="w-8 h-8 min-w-[32px] h-8 flex items-center justify-center rounded-md border border-hairline text-xl leading-none"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      {/* Overlay Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 font-lato">
        {chatError && (
          <div className="bg-red-50 border border-red-100 rounded-lg p-2 text-red-800 text-xs">
            {chatError}
          </div>
        )}
        {chatHistory.map((msg) => (
          <div
            key={msg.id}
            className={`flex max-w-[85%] gap-2 ${msg.role === "user" ? "ml-auto justify-end" : "mr-auto justify-start"}`}
          >
            <div
              className={`rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                msg.role === "user"
                  ? "bg-violet-50 text-violet-900 rounded-tl-none"
                  : "bg-slate-100 text-ink rounded-tr-none"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="border-t border-hairline p-3 flex items-center gap-2 font-lato">
        <input
          ref={inputRef}
          value={userMessage}
          onChange={(e) => setUserMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about this lecture..."
          className="flex-1 h-9 min-w-0 border border-hairline rounded-full px-4 text-sm text-ink bg-white outline-none focus:border-violet-400"
        />
        <button
          onClick={handleSendMessage}
          disabled={isSending}
          className="h-9 min-w-[44px] px-4 rounded-full bg-ink text-white text-sm border-none disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}

AICompanion.displayName = "AICompanion";
