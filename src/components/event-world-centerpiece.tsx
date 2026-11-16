"use client";

import React from "react";
import { EventWorldTheme } from "@/lib/event-world-themes";

interface EventWorldCenterpieceProps {
  theme?: EventWorldTheme;
  logoUrl?: string;
  size?: number; // size in px (e.g. 240, 320, 380)
  interactive?: boolean;
}

export function EventWorldCenterpiece({
  logoUrl = "/mascot/ceti_transparent.png",
  size = 340,
}: EventWorldCenterpieceProps) {
  // =========================================================================
  // STANDALONE HERO MASCOT (TANPA LINGKARAN / TANPA RODA BAJAK LAUT)
  // Maskot Tampil Penuh, Bebas, Gagah, Tajam & Bernuansa Emas & Merah Membara
  // =========================================================================
  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: Math.round(size * 1.15) }}
    >
      {/* 1. Dramatic Crimson & Golden Flame Aura Glow (Belakang Maskot) */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#DC2626]/40 via-[#991B1B]/30 to-amber-500/20 blur-3xl pointer-events-none scale-125" />
      <div className="absolute inset-8 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />

      {/* 2. Soft Ground Shadow & Glowing Pedestal Underneath Mascot Feet */}
      <div className="absolute bottom-2 w-3/4 h-8 bg-black/70 rounded-[100%] blur-md pointer-events-none" />
      <div className="absolute bottom-3 w-1/2 h-3 bg-red-600/30 rounded-[100%] blur-sm pointer-events-none" />
      <div className="absolute bottom-3.5 w-1/3 h-1.5 bg-amber-400/40 rounded-[100%] blur-[2px] pointer-events-none" />

      {/* 3. THE HERO MASCOT (TAMPIL GAGAH PENUH TANPA LINGKARAN) */}
      <div className="relative z-10 w-full h-full flex items-center justify-center animate-float-slow p-2">
        <img
          src={logoUrl}
          alt="Maskot Resmi Kejuaraan"
          className="w-full h-full object-contain filter drop-shadow-[0_15px_30px_rgba(0,0,0,0.9)] drop-shadow-[0_0_30px_rgba(220,38,38,0.5)] drop-shadow-[0_0_12px_rgba(253,203,110,0.6)] transition-transform duration-500 hover:scale-105"
        />
      </div>
    </div>
  );
}
