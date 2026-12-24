import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleButtonProps {
  isDarkMode: boolean;
  onToggle: () => void;
}

const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  isDarkMode,
  onToggle,
}) => {
  const [isInHero, setIsInHero] = useState(true);

  useEffect(() => {
    const heroEl = document.getElementById("hero");

    if (heroEl && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          setIsInHero(entry.isIntersecting);
        },
        { threshold: 0.2 }
      );
      observer.observe(heroEl);
      return () => observer.disconnect();
    }

    const onScroll = () => {
      setIsInHero(window.scrollY < window.innerHeight * 0.8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const label = isDarkMode ? "Switch to light mode" : "Switch to dark mode";

  return (
    <AnimatePresence>
      {isInHero && (
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] sm:top-6 sm:right-6 z-50"
        >
          <motion.button
            type="button"
            onClick={onToggle}
            aria-label={label}
            title={label}
            whileTap={{ scale: 0.92 }}
            className="flex h-8 w-10 sm:h-9 sm:w-11 items-center justify-center rounded-md border border-black/10 bg-white/20 text-gray-800 opacity-60 backdrop-blur-md transition-[opacity,background-color,border-color] duration-200 hover:border-black/20 hover:bg-white/40 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-adaptive/60 active:opacity-100 dark:border-white/15 dark:bg-white/10 dark:text-amber-300 dark:hover:border-white/25 dark:hover:bg-white/20"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDarkMode ? "sun" : "moon"}
                initial={{ rotate: -45, scale: 0.7, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 45, scale: 0.7, opacity: 0 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="flex items-center justify-center"
              >
                {isDarkMode ? (
                  <Sun className="h-[15px] w-[15px] sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
                ) : (
                  <Moon className="h-[15px] w-[15px] sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ThemeToggleButton;
