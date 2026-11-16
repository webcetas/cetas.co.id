"use client";

import React, { useState, useEffect, useRef } from "react";
import { EventWorldTheme } from "@/lib/event-world-themes";
import { EventWorldCenterpiece } from "@/components/event-world-centerpiece";

interface EventWorldEntranceProps {
  theme: EventWorldTheme;
  eventTitle: string;
  mascotUrl?: string;
  onEnter: () => void;
}

export function EventWorldEntrance({
  theme,
  eventTitle,
  mascotUrl,
  onEnter,
}: EventWorldEntranceProps) {
  const [progress, setProgress] = useState(15);
  const [isReady, setIsReady] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const hasTriggeredRef = useRef(false);

  const handleEnterClick = () => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    setIsExiting(true);
    setTimeout(() => {
      onEnter();
    }, 450); // 450ms smooth fade transition
  };

  // Cepat mencapai 100% dan LANGSUNG MASUK OTOMATIS tanpa harus ketuk tombol!
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setIsReady(true);
          // BEGITU 100% LANGSUNG MASUK OTOMATIS!
          if (!hasTriggeredRef.current) {
            setTimeout(() => {
              handleEnterClick();
            }, 180);
          }
          return 100;
        }
        return Math.min(100, prev + Math.floor(Math.random() * 25) + 20);
      });
    }, 110);

    return () => clearInterval(timer);
  }, []);

  return (
    <div
      onClick={handleEnterClick}
      title="Ketuk layar untuk langsung masuk"
      className={`fixed inset-0 z-[999] flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden bg-gradient-to-b ${theme.bgGradient} text-white transition-all duration-500 cursor-pointer ${
        isExiting ? "opacity-0 pointer-events-none scale-105" : "opacity-100"
      }`}
    >
      {/* 1. Ambient Background Grid & Star Dust Particles */}
      <div className="absolute inset-0 bg-[radial-gradient(#FFF2A3_1px,transparent_1px)] [background-size:32px_32px] opacity-10 pointer-events-none" />
      <div
        className="absolute w-[600px] h-[600px] rounded-full blur-3xl pointer-events-none"
        style={{ backgroundColor: theme.ambientGlow }}
      />

      {/* Floating Sparkles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[
          { top: "15%", left: "12%", size: 6, delay: "0s" },
          { top: "25%", right: "18%", size: 8, delay: "1.2s" },
          { top: "70%", left: "15%", size: 7, delay: "2.1s" },
          { top: "80%", right: "22%", size: 5, delay: "0.8s" },
          { top: "45%", left: "8%", size: 9, delay: "1.7s" },
          { top: "35%", right: "10%", size: 6, delay: "2.5s" },
        ].map((star, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-amber-300 animate-pulse"
            style={{
              top: star.top,
              left: star.left,
              right: star.right,
              width: star.size,
              height: star.size,
              boxShadow: "0 0 12px #FFEAA7, 0 0 20px #D4AF37",
              animationDelay: star.delay,
              animationDuration: "3s",
            }}
          />
        ))}
      </div>

      {/* 2. STANDALONE HERO MASCOT (TANPA LINGKARAN) */}
      <div className="relative z-10 mb-4 drop-shadow-2xl">
        <EventWorldCenterpiece
          theme={theme}
          logoUrl={mascotUrl}
          size={250}
        />
      </div>

      {/* 3. Event Identity Pillar */}
      <div className="relative z-10 text-center max-w-lg space-y-3 px-2">
        {/* Themed Pill Badge */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-black/60 border border-amber-400/40 text-[#FFF2A3] text-xs font-mono font-bold tracking-wider shadow-md backdrop-blur-md">
          <span>{theme.openingIcon}</span>
          <span className="uppercase">{eventTitle}</span>
        </div>

        {/* 3D Gold Embossed Title */}
        <h1
          className="text-4xl sm:text-6xl font-black tracking-tight font-serif uppercase drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]"
          style={{
            background: "linear-gradient(180deg, #FFF9D2 0%, #E2B755 50%, #8C6115 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.9))",
          }}
        >
          {eventTitle}
        </h1>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm font-bold tracking-widest uppercase text-slate-300 font-serif">
          {theme.openingSubtitle}
        </p>

        {/* 4. Progress Loading Bar (Begitu 100% Langsung Masuk Otomatis!) */}
        <div className="pt-3 max-w-sm mx-auto space-y-2">
          <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-300">
            <span className="flex items-center gap-1.5 text-amber-300">
              {progress >= 100 ? "✓ SIAP MEMASUKI ARENA" : theme.openingProgressLabel}
            </span>
            <span className="text-amber-400 font-black">{progress}%</span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-950/80 border border-amber-500/30 overflow-hidden p-0.5 shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-200 transition-all duration-150 shadow-[0_0_12px_#D4AF37]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* 5. Status / Petunjuk Ketuk */}
        <div className="pt-2 text-[11px] text-amber-200/80 font-serif tracking-wider animate-pulse">
          {progress >= 100 ? "Memasuki panggung utama..." : "Ketuk layar kapan saja untuk langsung masuk →"}
        </div>
      </div>
    </div>
  );
}
