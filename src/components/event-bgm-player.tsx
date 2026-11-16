"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Volume2, VolumeX, Play, Pause } from "lucide-react";

interface EventBgmPlayerProps {
  audioUrl?: string;
  bgmUrl?: string;
  songTitle?: string;
  bgmTitle?: string;
  themeColor?: string;
  accentClass?: string;
  autoPlay?: boolean;
}

export function EventBgmPlayer({
  audioUrl,
  bgmUrl,
  songTitle,
  bgmTitle,
  accentClass = "from-amber-500 via-orange-500 to-red-600",
  autoPlay = true,
}: EventBgmPlayerProps) {
  const effectiveAudioUrl =
    audioUrl ||
    bgmUrl ||
    "/audio/baravos-heroic-anthem.mp3";
  const effectiveSongTitle =
    songTitle ||
    bgmTitle ||
    "Heroic Triumph (Mars Baravos)";

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Play audio safely handling browser autoplay restrictions
  const playAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = false;
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        // Autoplay policy prevented immediate playback without user interaction
        setIsPlaying(false);
      });
  }, []);

  // Instant Autoplay On Mount + Global User Gesture Unlock
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = 0.55;

    if (!autoPlay) return;

    // 1. Coba langsung putar musik saat halaman terbuka
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        // 2. Jika browser meminta user gesture (klik/sentuh pertama kali), pasang listener global
        const unlockAudioOnGesture = () => {
          if (audioRef.current && audioRef.current.paused) {
            audioRef.current
              .play()
              .then(() => {
                setIsPlaying(true);
                cleanupListeners();
              })
              .catch(() => {});
          }
        };

        const cleanupListeners = () => {
          window.removeEventListener("click", unlockAudioOnGesture);
          window.removeEventListener("touchstart", unlockAudioOnGesture);
          window.removeEventListener("keydown", unlockAudioOnGesture);
          window.removeEventListener("pointerdown", unlockAudioOnGesture);
        };

        window.addEventListener("click", unlockAudioOnGesture, { passive: true, once: true });
        window.addEventListener("touchstart", unlockAudioOnGesture, { passive: true, once: true });
        window.addEventListener("keydown", unlockAudioOnGesture, { passive: true, once: true });
        window.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true, once: true });
      });
    window.addEventListener("cetas:play-bgm", playAudio);
    return () => {
      window.removeEventListener("cetas:play-bgm", playAudio);
    };
  }, [effectiveAudioUrl, autoPlay, playAudio]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      playAudio();
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audioRef.current) return;
    audioRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 right-3 sm:right-6 z-40 select-none no-print">
      <audio
        ref={audioRef}
        src={effectiveAudioUrl}
        loop
        preload="auto"
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <div
        onClick={togglePlay}
        className="group relative flex items-center gap-2 rounded-full bg-[#120205]/95 backdrop-blur-xl border border-amber-500/40 p-1.5 pr-3.5 shadow-[0_10px_30px_rgba(0,0,0,0.8)] transition-all hover:scale-105 hover:border-amber-400 cursor-pointer"
      >
        {/* Play / Pause Primary Button */}
        <button
          type="button"
          aria-label={isPlaying ? "Jeda Musik" : "Putar Musik BGM"}
          className={`relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-r ${accentClass} text-white shadow-md shadow-red-950/40 transition-all active:scale-95 shrink-0`}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5 fill-white text-white" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-white text-white ml-0.5" />
          )}

          {isPlaying && (
            <span className="absolute -inset-1 rounded-full border border-amber-400/50 animate-ping pointer-events-none" />
          )}
        </button>

        {/* Music Info & Animated Equalizer Waves */}
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-200 font-serif">
              MARS BGM
            </span>

            {/* Equalizer Sound Waves */}
            <div className="flex items-end gap-0.5 h-3">
              <span
                className={`w-0.5 bg-amber-400 rounded-full transition-all duration-300 ${
                  isPlaying ? "h-3 animate-pulse" : "h-1 opacity-40"
                }`}
              />
              <span
                className={`w-0.5 bg-orange-400 rounded-full transition-all duration-200 ${
                  isPlaying ? "h-2.5 animate-bounce" : "h-1 opacity-40"
                }`}
              />
              <span
                className={`w-0.5 bg-red-400 rounded-full transition-all duration-300 ${
                  isPlaying ? "h-3.5 animate-pulse" : "h-1 opacity-40"
                }`}
              />
              <span
                className={`w-0.5 bg-amber-300 rounded-full transition-all duration-150 ${
                  isPlaying ? "h-2 animate-bounce" : "h-1 opacity-40"
                }`}
              />
            </div>
          </div>

          <span className="text-[9px] text-amber-300/80 max-w-[120px] sm:max-w-[160px] truncate font-medium">
            {isPlaying ? effectiveSongTitle : "Ketuk untuk putar musik"}
          </span>
        </div>

        {/* Volume / Mute Button */}
        {isPlaying && (
          <button
            type="button"
            onClick={toggleMute}
            className="p-1 rounded-full text-slate-400 hover:text-white transition active:scale-95 ml-1"
            aria-label="Mute / Unmute"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-amber-300" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
