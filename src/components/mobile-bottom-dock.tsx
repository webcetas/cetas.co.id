"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Ticket,
  Vote,
  UserPlus,
  MessageCircle,
  LogIn,
} from "lucide-react";

export function MobileBottomDock() {
  const pathname = usePathname();

  // Jangan tampilkan bottom dock di halaman admin atau event microsite (microsite memiliki dock event tersendiri)
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/e/") ||
    (pathname.startsWith("/events/") && pathname !== "/events")
  ) {
    return null;
  }

  const dockItems = [
    {
      href: "/",
      label: "Beranda",
      icon: Home,
      isActive: pathname === "/",
    },
    {
      href: "/events",
      label: "Tiket",
      icon: Ticket,
      isActive: pathname.startsWith("/events"),
    },
    {
      href: "/vote",
      label: "E-Voting",
      icon: Vote,
      isActive: pathname.startsWith("/vote"),
      badge: "LIVE",
    },
    {
      href: "#login",
      label: "Masuk",
      icon: LogIn,
      isLoginAction: true,
    },
    {
      href: "#helpdesk",
      label: "Bantuan",
      icon: MessageCircle,
      isExternal: true,
    },
  ];

  return (
    <div className="fixed bottom-3 inset-x-3 z-40 md:hidden pointer-events-none select-none dock-container no-print">
      <nav
        aria-label="Mobile Bottom Navigation"
        className="pointer-events-auto mx-auto max-w-md rounded-2xl bg-[#070D1E]/95 backdrop-blur-2xl border border-blue-500/30 shadow-[0_10px_35px_-5px_rgba(0,0,0,0.7)] px-2 py-1.5 flex items-center justify-around"
      >
        {dockItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;

          if (item.isLoginAction) {
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("cetas:open-login"));
                  }
                }}
                className="group relative flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer text-cyan-400 hover:text-white"
                title="Masuk / Login Akun CETAS"
              >
                <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/15 text-[#00D9FF] group-hover:bg-cyan-500/30 transition-colors shadow-[0_0_10px_rgba(0,217,255,0.25)] border border-cyan-400/30">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[9px] font-black mt-0.5 tracking-tight text-cyan-300">
                  {item.label}
                </span>
              </button>
            );
          }

          if (item.isExternal) {
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("cetas:open-mascot-modal"));
                  }
                }}
                className="group relative flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer text-slate-400 hover:text-emerald-400"
                title="Buka Asisten CS WhatsApp CETAS"
              >
                <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500/20 transition-colors">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[9px] font-bold mt-0.5 tracking-tight text-slate-300">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <Link
              key={item.label}
              href={item.href}
              className={`relative flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all duration-200 active:scale-95 ${
                active ? "text-[#00D9FF]" : "text-slate-400 hover:text-white"
              }`}
            >
              <div
                className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
                  active
                    ? "bg-[#00D9FF]/20 text-[#00D9FF] shadow-[0_0_12px_rgba(0,217,255,0.4)]"
                    : "hover:bg-blue-950/40"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.badge && (
                  <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-[8px] font-black text-slate-950 leading-none shadow-sm animate-pulse">
                    {item.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[9px] font-bold mt-0.5 tracking-tight ${
                  active ? "text-[#00D9FF] font-black" : "text-slate-400"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
