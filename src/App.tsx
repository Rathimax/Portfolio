import { Suspense, lazy, useEffect, useState } from "react";
import { useRoutes, Routes, Route, useLocation } from "react-router-dom";
import Home from "./components/home";
import ThemeToggleButton from "./components/ThemeToggleButton";
import Preloader from "./components/Preloader";
import ScrollProgressBar from "./components/ScrollProgressBar";
import routes from "tempo-routes";
import { Analytics } from "@vercel/analytics/react";

const AdminPage = lazy(() => import("./pages/AdminPage"));

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);

    if (newTheme) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Save theme preference to localStorage
    localStorage.setItem("theme", newTheme ? "dark" : "light");
  };

  useEffect(() => {
    // Check if we're in a browser environment
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    // Check for saved theme preference first
    const savedTheme = localStorage.getItem("theme");
    let initialTheme = true; // default to dark

    if (savedTheme) {
      initialTheme = savedTheme === "dark";
    } else {
      // Check system preference if no saved preference
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      initialTheme = mediaQuery.matches;
    }

    // Set initial theme
    setIsDarkMode(initialTheme);

    // Apply theme to document
    if (initialTheme) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Only listen to system changes if no saved preference
    if (!savedTheme) {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

      // Listen for changes in system preference only if no saved preference
      const handleChange = (e: MediaQueryListEvent) => {
        setIsDarkMode(e.matches);
        if (e.matches) {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      };

      // Check if addEventListener is available
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener("change", handleChange);
      } else if (mediaQuery.addListener) {
        // Fallback for older browsers
        mediaQuery.addListener(handleChange);
      }

      // Cleanup
      return () => {
        if (mediaQuery.removeEventListener) {
          mediaQuery.removeEventListener("change", handleChange);
        } else if (mediaQuery.removeListener) {
          // Fallback for older browsers
          mediaQuery.removeListener(handleChange);
        }
      };
    }
  }, []);

  return (
    <>
      {!isAdminRoute && isLoading && <Preloader onComplete={() => setIsLoading(false)} />}
      {!isAdminRoute && !isLoading && <ScrollProgressBar />}
      <Suspense fallback={<p>Loading...</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/admin"
            element={
              <AdminPage isDarkMode={isDarkMode} onToggleTheme={toggleTheme} />
            }
          />
        </Routes>
        {import.meta.env.VITE_TEMPO === "true" && useRoutes(routes)}
        {!isAdminRoute && (
          <ThemeToggleButton isDarkMode={isDarkMode} onToggle={toggleTheme} />
        )}
      </Suspense>
      <Analytics />
    </>
  );
}

export default App;
