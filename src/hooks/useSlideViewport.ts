import { useEffect, useRef, useState } from "react";

export interface SlideViewportState {
  currentSlide: number;
  totalSlides: number;
  setCurrentSlide: (slide: number) => void;
  goToSlide: (slide: number) => void;
  goNext: () => void;
  goPrev: () => void;
}

/**
 * Manages horizontal swipe navigation for multi-slide lectures.
 * Swipe left = next slide, swipe right = previous slide.
 * Only triggers when |dx| > 50 and |dx| > |dy| * 1.5 (vertical scroll priority).
 */
export function useSlideViewport(
  totalSlides: number,
  initialSlide = 0,
  onSlideChange?: (slide: number) => void
): SlideViewportState {
  const [currentSlide, setCurrentSlideState] = useState(initialSlide);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isSwipingRef = useRef(false);

  const setCurrentSlide = (slide: number) => {
    const clamped = Math.max(0, Math.min(totalSlides - 1, slide));
    setCurrentSlideState(clamped);
    onSlideChange?.(clamped);
  };

  const goNext = () => setCurrentSlide(currentSlide + 1);
  const goPrev = () => setCurrentSlide(currentSlide - 1);
  const goToSlide = (slide: number) => setCurrentSlide(slide);

  useEffect(() => {
    const viewport = document.documentElement;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
      isSwipingRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;

      // Detect horizontal swipe intent: |dx| > 50 and |dx| > |dy| * 1.5
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        isSwipingRef.current = true;
        e.preventDefault(); // Prevent vertical scroll during horizontal swipe
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStartRef.current) {
        touchStartRef.current = null;
        isSwipingRef.current = false;
        return;
      }
      if (!isSwipingRef.current) {
        touchStartRef.current = null;
        isSwipingRef.current = false;
        return;
      }
      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;

      // Only trigger navigation if |dx| > 50 and |dx| > |dy| * 1.5
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) {
          // Swipe left → next slide
          goNext();
        } else {
          // Swipe right → previous slide
          goPrev();
        }
      }
      touchStartRef.current = null;
      isSwipingRef.current = false;
    };

    viewport.addEventListener("touchstart", handleTouchStart, { passive: true });
    viewport.addEventListener("touchmove", handleTouchMove, { passive: false });
    viewport.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      viewport.removeEventListener("touchstart", handleTouchStart);
      viewport.removeEventListener("touchmove", handleTouchMove);
      viewport.removeEventListener("touchend", handleTouchEnd);
    };
  }, [currentSlide, totalSlides]);

  return {
    currentSlide,
    totalSlides,
    setCurrentSlide,
    goToSlide,
    goNext,
    goPrev,
  };
}