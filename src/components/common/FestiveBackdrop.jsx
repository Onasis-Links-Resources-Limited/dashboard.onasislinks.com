
import { useEffect, useMemo, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import "./FestiveBackdrop.css";

const FestiveBackdrop = ({ enabled = true }) => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const handleChange = () => {
      setReducedMotion(mediaQuery.matches);
    };

    handleChange();

    mediaQuery.addEventListener?.("change", handleChange);

    return () => {
      mediaQuery.removeEventListener?.("change", handleChange);
    };
  }, []);

  const snowflakes = useMemo(() => {
    const count = 55;

    return Array.from({ length: count }, (_, i) => {
      const random = (seed) => {
        const value = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
        return value - Math.floor(value);
      };

      const depth = random(1);

      return {
        id: i,
        left: random(2) * 100,
        size: 1.5 + depth * 3,
        duration: 12 + random(3) * 16,
        delay: -random(4) * 25,
        sway: (random(5) - 0.5) * 50,
        opacity: 0.2 + random(6) * 0.55,
        blur: depth > 0.65 ? 1.2 : 0,
        depth,
      };
    });
  }, []);

  const shootingStars = [
    { top: "14%", left: "12%", delay: "4s", duration: "2.4s" },
    { top: "24%", left: "62%", delay: "13s", duration: "2.8s" },
    { top: "8%", left: "42%", delay: "24s", duration: "2.2s" },
  ];

  if (!enabled || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className={`festive-backdrop ${isDark ? "is-dark" : "is-light"}`}
    >
      {/* Ambient atmosphere */}
      <div className="festive-ambient">
        <div className="ambient-orb orb-red" />
        <div className="ambient-orb orb-blue" />
        <div className="ambient-orb orb-green" />
      </div>

      {/* Soft distant snowfall */}
      <div className="snow-layer snow-distant">
        {snowflakes
          .filter((flake) => flake.depth > 0.65)
          .map((flake) => (
            <span
              key={flake.id}
              className="snowflake"
              style={{
                left: `${flake.left}%`,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                opacity: flake.opacity * 0.5,
                filter: `blur(${flake.blur}px)`,
                animationDuration: `${flake.duration * 1.4}s`,
                animationDelay: `${flake.delay}s`,
                "--snow-sway": `${flake.sway}px`,
              }}
            />
          ))}
      </div>

      {/* Main snowfall */}
      <div className="snow-layer">
        {snowflakes.map((flake) => (
          <span
            key={flake.id}
            className="snowflake"
            style={{
              left: `${flake.left}%`,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              filter: `blur(${flake.blur}px)`,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--snow-sway": `${flake.sway}px`,
            }}
          />
        ))}
      </div>

      {/* Shooting stars */}
      <div className="shooting-stars">
        {shootingStars.map((star, index) => (
          <span
            key={index}
            className="shooting-star"
            style={{
              top: star.top,
              left: star.left,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ))}
      </div>

      {/* Frosted horizon */}
      <div className="festive-horizon" />
    </div>
  );
};

export default FestiveBackdrop;
