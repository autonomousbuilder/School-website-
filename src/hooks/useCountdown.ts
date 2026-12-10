import { useState, useEffect, useCallback } from "react";
import { formatTime } from "../lib/utils";

interface UseCountdownReturn {
  timeLeft: number;
  formattedTime: string;
  isActive: boolean;
  startCountdown: () => void;
  pauseCountdown: () => void;
  resetCountdown: (newDurationMinutes: number) => void;
}

export function useCountdown(durationMinutes: number, onComplete?: () => void): UseCountdownReturn {
  const [secondsLeft, setSecondsLeft] = useState(durationMinutes * 60);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    if (isActive && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsActive(false);
            onComplete?.();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive, secondsLeft, onComplete]);

  const formattedTime = formatTime(secondsLeft);

  const startCountdown = useCallback(() => {
    setIsActive(true);
  }, []);

  const pauseCountdown = useCallback(() => {
    setIsActive(false);
  }, []);

  const resetCountdown = useCallback((newDurationMinutes: number) => {
    setSecondsLeft(newDurationMinutes * 60);
    setIsActive(false);
  }, []);

  return { timeLeft: secondsLeft, formattedTime, isActive, startCountdown, pauseCountdown, resetCountdown };
}