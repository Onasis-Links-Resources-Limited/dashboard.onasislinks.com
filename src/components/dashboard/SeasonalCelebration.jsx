import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { X, Music, Music2, Sparkles } from "lucide-react";
import { celebrate } from "celebrate-js";

/**
 * Fires once per season (Christmas / New Year) per user.
 * Uses a bottom-sheet like WelcomeCelebration, with a Play button for audio
 * (autoplay is blocked by browsers — user gesture required).
 */
const SEASONS = {
  christmas: {
    id: "christmas-2025",                       // bump each year
    match: (d) => d.getMonth() === 11 && d.getDate() >= 20 && d.getDate() <= 26,
    title: "Merry Christmas! 🎄",
    message: (name) =>
      `Wishing you and the whole team a restful, joyful season, ${name}. ` +
      `Thank you for everything you've poured into this year.`,
    cta: "Open the celebration",
    audio: "/audio/christmas-jingle.mp3",
    emoji: "🎄",
    colors: ["#C3110C", "#E6501B", "#FFD700", "#1B5E20", "#FFFFFF"],
  },
  newyear: {
    id: "newyear-2026",
    match: (d) =>
      (d.getMonth() === 11 && d.getDate() >= 29) ||  // Dec 29–31
      (d.getMonth() === 0 && d.getDate() <= 2),       // Jan 1–2
    title: "Happy New Year! 🎉",
    message: (name) =>
      `Here's to a bold, bright year ahead, ${name}. ` +
      `Let's make this one count — together.`,
    cta: "Ring it in",
    audio: "/audio/new-year-chime.mp3",
    emoji: "🎉",
    colors: ["#C3110C", "#E6501B", "#FFD700", "#7C3AED", "#FFFFFF"],
  },
};

const SeasonalCelebration = () => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [activeSeason, setActiveSeason] = useState(null);
  const [show, setShow] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);

  // Detect season and whether this user has already dismissed it
  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const season = Object.values(SEASONS).find((s) => s.match(now));
    if (!season) return;

    const key = `onasis_season_seen_${season.id}`;
    if (localStorage.getItem(key)) return;
    if (!localStorage.getItem("onasis_welcome_seen")) return;

    // Small delay so the dashboard renders first
    const t = setTimeout(() => {
      setActiveSeason(season);
      setShow(true);
      // Fire the visual celebration without sound (audio needs a gesture)
      celebrate.confetti({
        duration: 3000,
        particleCount: 120,
        colors: season.colors,
      });
    }, 800);
    return () => clearTimeout(t);
  }, [user]);

  const handlePlay = async () => {
    if (!activeSeason) return;
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio(activeSeason.audio);
        audioRef.current.addEventListener("ended", () => setIsPlaying(false));
      }
      await audioRef.current.play();
      setIsPlaying(true);
      // Extra confetti on tap — reward for interacting
      celebrate.confetti({
        duration: 2500,
        particleCount: 80,
        colors: activeSeason.colors,
      });
    } catch (err) {
      console.warn("Audio play failed:", err);
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  };

  const handleDismiss = () => {
    handleStop();
    if (activeSeason) {
      localStorage.setItem(`onasis_season_seen_${activeSeason.id}`, "true");
    }
    setShow(false);
  };

  if (!activeSeason) return null;

  const firstName =
    user?.first_name || user?.name?.split(" ")[0] || "there";

  return (
    <AnimatePresence>
      {show && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-9998 bg-black/40 backdrop-blur-sm"
            onClick={handleDismiss}
          />

          <motion.div
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 28, delay: 0.2 }}
            className={`fixed bottom-0 left-0 right-0 z-9999 mx-auto max-w-lg rounded-t-3xl shadow-2xl border-t ${
              isDark ? "bg-[#1A1A1A] border-[#2A2A2A]" : "bg-white border-gray-200"
            }`}
          >
            <button
              onClick={handleDismiss}
              className={`absolute top-4 right-4 p-2 rounded-full transition-colors ${
                isDark
                  ? "hover:bg-[#2A2A2A] text-gray-400"
                  : "hover:bg-gray-100 text-gray-500"
              }`}
              aria-label="Dismiss"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-8 pt-10 text-center">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.35, type: "spring", stiffness: 200 }}
                className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#C3110C] to-[#E6501B] text-4xl"
              >
                {activeSeason.emoji}
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
                className={`text-3xl font-bold mb-3 ${
                  isDark ? "text-white" : "text-[#280905]"
                }`}
              >
                {activeSeason.title}
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55 }}
                className={`text-base mb-6 ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {activeSeason.message(firstName)}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                className="flex gap-3"
              >
                <button
                  onClick={isPlaying ? handleStop : handlePlay}
                  className={`flex-1 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
                    isPlaying
                      ? "bg-gray-200 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300"
                      : "bg-gradient-to-r from-[#C3110C] to-[#E6501B] text-white hover:scale-[1.02] hover:shadow-lg"
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <Music2 className="w-5 h-5" />
                      Stop music
                    </>
                  ) : (
                    <>
                      <Music className="w-5 h-5" />
                      Play the tune
                    </>
                  )}
                </button>

                <button
                  onClick={handleDismiss}
                  className={`px-5 py-3 rounded-xl font-semibold transition-all ${
                    isDark
                      ? "bg-[#2A2A2A] text-gray-300 hover:bg-[#333]"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Close
                </button>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.75 }}
                className={`mt-4 text-xs ${
                  isDark ? "text-gray-500" : "text-gray-400"
                }`}
              >
                <Sparkles className="w-3 h-3 inline mr-1" />
                You'll only see this once this season
              </motion.p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SeasonalCelebration;