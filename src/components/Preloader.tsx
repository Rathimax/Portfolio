import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FountainSignatureEffect } from "./ui/fountain-signature-effect";

interface PreloaderProps {
  onComplete: () => void;
}

const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isSliding, setIsSliding] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const hasNotifiedRef = useRef(false);
  const pauseTimerRef = useRef<number | null>(null);

  // Detect theme — same logic as App.tsx
  const getIsDark = () => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
  };
  const [isDark] = useState<boolean>(getIsDark);

  useEffect(() => {
    return () => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
      }
    };
  }, []);

  const finishOnce = () => {
    if (hasNotifiedRef.current) return;
    hasNotifiedRef.current = true;
    onComplete();
  };

  // Step 1: drawing finishes → brief pause → lift & fade signature
  const handleDrawComplete = () => {
    pauseTimerRef.current = window.setTimeout(
      () => setIsSliding(true),
      prefersReducedMotion ? 220 : 380
    );
  };

  // Step 2: signature lift done → fade out overlay → notify App on exit complete
  const handleSlideComplete = () => {
    if (!isSliding) return;
    setIsVisible(false);
  };

  return (
    <AnimatePresence onExitComplete={finishOnce}>
      {isVisible && (
        <motion.div
          key="preloader-overlay"
          role="status"
          aria-label="Loading portfolio"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.3 : 0.55,
            ease: "easeInOut",
          }}
          className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden ${
            isSliding ? "pointer-events-none" : ""
          } ${isDark ? "bg-[#0a0a0a]" : "bg-cloud-dancer"}`}
        >
          {/* Subtle dot-grid paper / obsidian surface texture */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: isDark
                ? "radial-gradient(circle, rgba(255, 255, 255, 0.055) 1px, transparent 1px)"
                : "radial-gradient(circle, rgba(17, 30, 78, 0.085) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              maskImage:
                "radial-gradient(ellipse 68% 60% at 50% 50%, black 35%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 68% 60% at 50% 50%, black 35%, transparent 100%)",
            }}
          />

          {/* Radial ambient ink glow */}
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
          >
            <div
              className={`w-[540px] h-[220px] rounded-full blur-3xl ${
                isDark ? "bg-white/[0.045]" : "bg-[#1b2f6e]/[0.07]"
              }`}
            />
          </div>

          {/* Fountain-pen signature — lifts smoothly on exit */}
          <motion.div
            className="relative z-10 px-6"
            animate={
              isSliding
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { y: -88, opacity: 0 }
                : { y: 0, opacity: 1 }
            }
            transition={
              isSliding
                ? {
                    duration: prefersReducedMotion ? 0.25 : 0.6,
                    ease: [0.22, 1, 0.36, 1],
                  }
                : { duration: 0 }
            }
            onAnimationComplete={handleSlideComplete}
          >
            <FountainSignatureEffect
              speed={0.9}
              variant={isDark ? "dark" : "light"}
              className="h-32 sm:h-40 md:h-48 w-auto"
              onAnimationComplete={handleDrawComplete}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Preloader;
