import { useState } from "react";

export interface AudioOverlayState {
  wasPlayingBeforeOverlay: boolean;
  setWasPlayingBeforeOverlay: (value: boolean) => void;
  isAnyOverlayOpen: boolean;
  setIsAnyOverlayOpen: (value: boolean) => void;
}

/**
 * Manages audio auto-pause/resume state machine for overlay interactions.
 *
 * State machine:
 * 1. Audio starts (playing or paused)
 * 2. Open any overlay → record wasPlayingBeforeOverlay = isPlaying, pause audio
 * 3. Switch between overlays → audio stays paused, wasPlayingBeforeOverlay preserved
 * 4. Close last overlay → resume only if wasPlayingBeforeOverlay && !ended
 * 5. Reset wasPlayingBeforeOverlay = false after resume decision
 */
export function useAudioOverlayState(): AudioOverlayState {
  const [wasPlayingBeforeOverlay, setWasPlayingBeforeOverlay] = useState(false);
  const [isAnyOverlayOpen, setIsAnyOverlayOpen] = useState(false);

  return {
    wasPlayingBeforeOverlay,
    setWasPlayingBeforeOverlay,
    isAnyOverlayOpen,
    setIsAnyOverlayOpen,
  };
}