import { useEffect, useRef } from "react";

interface NotePadProps {
  noteText: string;
  setNoteText: (text: string) => void;
  onClose: () => void;
}

export default function NotePad({
  noteText,
  setNoteText,
  onClose,
}: NotePadProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  return (
    <div className="absolute left-3 right-3 bottom-20 z-20 rounded-lg border border-hairline shadow-lg bg-canvas-white flex flex-col max-h-60vh">
      {/* Overlay Header */}
      <div className="h-12 flex items-center justify-between px-4 border-b border-hairline">
        <span className="font-semibold text-sm text-ink font-lato">Note Pad</span>
        <button
          onClick={onClose}
          className="w-8 h-8 min-w-[32px] h-8 flex items-center justify-center rounded-md border border-hairline text-xl leading-none"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      {/* Overlay Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <textarea
          ref={textareaRef}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Take notes for this lecture..."
          className="w-full h-full min-h-[120px] border border-lavender-border rounded-lg bg-soft-lavender p-3 text-sm font-lato text-ink resize-none"
          aria-label="Lecture notes"
        />
      </div>
    </div>
  );
}

NotePad.displayName = "NotePad";