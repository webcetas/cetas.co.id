"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Wrench,
  AlertTriangle,
  Clock,
  Shield,
  MessageCircle,
  ExternalLink,
  Lock,
  RefreshCw,
  Cpu,
} from "lucide-react";

export function MaintenanceScreen() {
  const [dots, setDots] = useState("");
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  useEffect(() => {
    const dotInterval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);

    const updateClock = () => {
      const now = new Date();
      setTimeRemaining(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "Asia/Jakarta",
        }) + " WIB"
      );
    };
    updateClock();
    const clockInterval = setInterval(updateClock, 1000);

    return () => {
      clearInterval(dotInterval);
      clearInterval(clockInterval);
    };
  }, []);

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden bg-[#06132E] text-white px-4 py-12 selection:bg-[#00D9FF] selection:text-[#06132E]">
      {/* Background Cybernetic Gradients & Mesh */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#00D9FF]/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-600/15 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-600/5 rounded-full blur-[180px]" />
        {/* Subtle Grid Overlay */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.4) 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      <div className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center">
        {/* CETAS Brand Logo */}
        <div className="mb-6 flex items-center justify-center">
          <div className="relative w-44 h-16 sm:w-52 sm:h-20 drop-shadow-[0_0_25px_rgba(0,217,255,0.3)]">
            <Image
              src="/logo/cetas_logo_transparent.png"
              alt="CETAS Official Logo"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs sm:text-sm font-mono font-semibold tracking-wide mb-6 backdrop-blur-md shadow-[0_0_15px_rgba(245,158,11,0.2)]">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
          </span>
          <span>SYSTEM NOTICE • PEMELIHARAAN SISTEM</span>
        </div>

        {/* Primary Headline: "Maintence" */}
        <div className="space-y-2 mb-6">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight font-mono text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-100 to-slate-400 drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)]">
            Maintence{dots}
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-cyan-400 font-semibold tracking-wide">
            Website CETAS Sedang Dalam Pemeliharaan
          </p>
        </div>

        {/* Card Container with Details */}
        <div className="w-full bg-[#0B1E48]/60 border border-white/10 rounded-2xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl mb-8 text-left space-y-4">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="p-2.5 sm:p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-[#00D9FF] shrink-0">
              <Cpu className="w-6 h-6 animate-spin-slow" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-white text-base sm:text-lg">
                Peningkatan Infrastruktur & Keamanan
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Untuk meningkatkan kualitas performa, keandalan server, dan
                keamanan data turnamen, saat ini seluruh layanan publik CETAS
                (Registrasi Pasukan, Cetas Vote, E-Ticketing, dan Portal
                Penilaian) dinonaktifkan sementara.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-400 font-mono">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Waktu Server: <strong className="text-white">{timeRemaining || "Memuat..."}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Data & Akun Terlindungi</span>
            </div>
          </div>
        </div>

        {/* Action Button: WhatsApp Customer Care */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto mb-10">
          <a
            href="https://wa.me/6281584682345?text=Halo%20Admin%20CETAS%2C%20saya%20ingin%20menanyakan%20perihal%20website%20CETAS%20yang%20sedang%20maintenance."
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#06132E] font-bold text-sm tracking-wide shadow-[0_0_25px_rgba(16,185,129,0.35)] transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <MessageCircle className="w-5 h-5 fill-current" />
            <span>Hubungi WhatsApp Resmi CETAS</span>
          </a>

          <button
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold text-sm transition-all"
          >
            <RefreshCw className="w-4 h-4 text-cyan-400" />
            <span>Muat Ulang Halaman</span>
          </button>
        </div>

        {/* Footer info & Discrete Admin Link */}
        <div className="pt-6 border-t border-white/10 w-full flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-3">
          <p>© {new Date().getFullYear()} CETAS — Centralized Electronic Tournament & Award System.</p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-cyan-400 transition-colors font-mono"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Portal Staf Admin</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
