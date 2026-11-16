"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  MessageCircle,
  X,
  Ticket,
  Award,
  ShoppingBag,
  Send as SendIcon,
  ChevronRight,
  Bot,
  Zap,
} from "lucide-react";

const WHATSAPP_NUMBER = "6281584682345"; // Official Cetas Support (081584682345)

interface QuickAction {
  id: string;
  label: string;
  icon: React.ElementType;
  message: string;
}

export function MascotWhatsAppWidget() {
  const pathname = usePathname();

  // Hide on admin and event microsite (microsite has its own event theme & mascot)
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/e/") ||
    (pathname.startsWith("/events/") && pathname !== "/events")
  ) {
    return null;
  }

  const [isOpen, setIsOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(true);
  const [customMessage, setCustomMessage] = useState("");

  useEffect(() => {
    const handleOpenModal = () => {
      setIsOpen(true);
      setShowBubble(false);
    };
    window.addEventListener("cetas:open-mascot-modal", handleOpenModal);
    return () => {
      window.removeEventListener("cetas:open-mascot-modal", handleOpenModal);
    };
  }, []);

  // Context-aware speech based on route
  const getContextualGreeting = () => {
    if (pathname.startsWith("/vote")) {
      return {
        tag: "Bantuan Cetas Vote",
        speech: "Hai! Mau dukung jagoanmu di Cetas Vote? Anty siap pandu cara voting dan verifikasi QRIS via WA!",
        defaultPrompt: "Halo Anty & Tim Cetas, saya ingin bertanya tentang cara vote dan verifikasi pembayaran QRIS di Cetas Vote.",
      };
    }
    if (pathname.startsWith("/events")) {
      return {
        tag: "Bantuan Tiket Event",
        speech: "Cari tiket konser atau kendala e-tiket QR? Chat Anty untuk konfirmasi pesanan atau bantuan gate masuk!",
        defaultPrompt: "Halo Anty & Tim Tiket Cetas, saya butuh konfirmasi / bantuan seputar tiket event.",
      };
    }
    if (pathname.startsWith("/production")) {
      return {
        tag: "Konsultasi Alat & Merch",
        speech: "Butuh sound system line-array, lighting panggung, atau videotron LED? Konsultasi vendor langsung ke WA tim produksi!",
        defaultPrompt: "Halo Tim Cetas Production, saya ingin konsultasi sewa peralatan event (sound/lighting/LED) dan merchandise.",
      };
    }
    if (pathname.startsWith("/ajukan-event")) {
      return {
        tag: "Pengajuan Event",
        speech: "Mau ajukan proposal acara atau pasang 'Iklan Cetas Kita'? Diskusikan langsung dengan tim kurator Cetas!",
        defaultPrompt: "Halo Tim Kurasi Cetas, kami ingin mendiskusikan proposal acara / slot Iklan Cetas Kita.",
      };
    }
    if (pathname.startsWith("/register-event")) {
      return {
        tag: "Pendaftaran Peserta",
        speech: "Ada kendala upload berkas lomba atau pendaftaran tim? Anty bantu hubungkan ke panitia ya!",
        defaultPrompt: "Halo Anty, saya butuh bantuan terkait pendaftaran peserta lomba / event di web Cetas.",
      };
    }
    if (pathname.startsWith("/admin")) {
      return {
        tag: "Helpdesk Admin",
        speech: "Halo Admin Cetas! Perlu bantuan seputar pengelolaan event, pendaftaran, atau tiket?",
        defaultPrompt: "Halo Tim Teknis Cetas, saya membutuhkan asistensi teknis seputar sistem backoffice admin.",
      };
    }
    return {
      tag: "Asisten Manusia Semut CETAS",
      speech: "Halo! Aku Anty, si Manusia Semut asisten resmi CETAS! Butuh info Tiket, Vote, atau Sewa Alat?",
      defaultPrompt: "Halo Anty & Tim Cetas, saya ingin berkonsultasi seputar layanan Centralized Electronic Tournament & Award System.",
    };
  };

  const contextInfo = getContextualGreeting();

  const quickActions: QuickAction[] = [
    {
      id: "vote_error",
      label: "Vote Gagal / Koin Belum Masuk",
      icon: Award,
      message: "Halo CS Cetas, saya mengalami kendala pada Cetas Vote: pembayaran sudah berhasil tetapi suara / vote belum masuk atau bertambah. Mohon bantuannya.",
    },
    {
      id: "ticket_missing",
      label: "E-Tiket QR Belum Diterima",
      icon: Ticket,
      message: "Halo Tim Tiket Cetas, saya sudah menyelesaikan pembayaran tiket event tetapi belum menerima file e-tiket / QR code di WhatsApp atau email saya. Mohon dicekkan pesanan saya.",
    },
    {
      id: "payment_issue",
      label: "Kendala Pembayaran / QRIS",
      icon: Zap,
      message: "Halo CS Cetas, pembayaran saya mengalami kendala (transaksi tertunda / QRIS tidak muncul / status belum terverifikasi). Mohon bantuan teknisnya.",
    },
    {
      id: "reg_issue",
      label: "Kendala Pendaftaran Peserta",
      icon: SendIcon,
      message: "Halo Panitia Cetas, saya mengalami kendala teknis saat registrasi peserta / upload berkas kontingen lomba. Mohon panduan.",
    },
  ];

  const handleSendToWhatsApp = (textToSend?: string) => {
    const message = textToSend || customMessage || contextInfo.defaultPrompt;
    const encoded = encodeURIComponent(message);
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      {/* FLOATING MASCOT BUTTON CONTAINER (Desktop Only - On mobile, integrated cleanly into bottom dock CS WA button) */}
      <div className="hidden md:flex fixed md:bottom-6 md:right-6 z-40 flex-col items-end select-none no-print">
        {/* SPEECH BUBBLE TEASER (Contextual Preview - Hidden on small mobile screens to prevent blocking content) */}
        {!isOpen && showBubble && (
          <div className="hidden sm:block relative mb-2 max-w-[270px] sm:max-w-xs animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="relative rounded-2xl bg-white p-3.5 shadow-xl border border-blue-200">
              {/* Close mini bubble */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowBubble(false);
                }}
                className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs shadow-xs transition"
                aria-label="Tutup pesan"
              >
                <X className="h-3 w-3" />
              </button>

              <div className="flex items-center gap-2 mb-1.5">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600">
                  {contextInfo.tag}
                </span>
                <span className="text-[10px] font-semibold text-slate-400">• Online</span>
              </div>

              <p
                onClick={() => setIsOpen(true)}
                className="cursor-pointer text-xs font-semibold text-slate-700 leading-snug hover:text-blue-600 transition"
              >
                &ldquo;{contextInfo.speech}&rdquo;
              </p>

              <div
                onClick={() => setIsOpen(true)}
                className="mt-2.5 flex items-center justify-between cursor-pointer pt-2 border-t border-blue-50 text-[11px] font-bold text-blue-600 hover:underline"
              >
                <span>Chat via WhatsApp</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>

            {/* Bubble pointer triangle */}
            <div className="absolute -bottom-1.5 right-8 h-3 w-3 rotate-45 bg-white border-r border-b border-blue-200" />
          </div>
        )}

        {/* MASCOT AVATAR TRIGGER (Clean Electric Blue Ant-Man) */}
        <div className="relative group">
          {/* Electric Blue Glow Ring */}
          <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600 opacity-70 blur-md group-hover:opacity-100 transition duration-300" />

          {/* Trigger Button containing AntmanMascot */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
              setShowBubble(false);
            }}
            className="relative flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-full bg-white p-1 shadow-2xl border-2 border-blue-500 hover:border-cyan-400 transition-transform active:scale-95 duration-200"
            title="Chat dengan Anty si Manusia Semut"
            aria-label="Buka Chat WhatsApp Anty"
          >
            {/* Mascot Avatar */}
            <div className="relative h-full w-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-b from-blue-100/60 via-slate-50 to-white">
              <Image
                src="/mascot/cetas_ant_waving.png"
                alt="Anty si Manusia Semut CETAS"
                width={70}
                height={120}
                className="w-auto h-[110%] object-contain mt-1 drop-shadow-md"
              />
            </div>

            {/* WhatsApp Brand Icon Badge */}
            <div className="absolute -bottom-1 -right-1 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-[#25D366] text-white shadow-md border-2 border-white">
              <MessageCircle className="h-3.5 w-3.5 fill-white" />
            </div>

            {/* Active Live Pulse */}
            <span className="absolute top-0 right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border border-white" />
            </span>
          </button>
        </div>
      </div>

      {/* WHATSAPP CONCIERGE MODAL DIALOG (CETAS ELECTRIC BLUE THEME) */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="relative w-full max-w-lg rounded-3xl bg-white text-slate-900 shadow-2xl border border-blue-100 overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header: Electric Blue & Navy Gradient */}
            <div className="relative bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-5 text-white overflow-hidden">
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="relative h-14 w-14 rounded-2xl bg-white/10 border border-cyan-400/40 p-0.5 shadow-md flex items-center justify-center overflow-hidden">
                    <Image
                      src="/mascot/cetas_ant_waving.png"
                      alt="Anty CETAS"
                      width={50}
                      height={90}
                      className="w-auto h-[120%] object-contain mt-1"
                    />
                    <span className="absolute bottom-0 right-0 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white" />
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base tracking-tight text-white flex items-center gap-1.5">
                        ANTY • Manusia Semut CETAS
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/30 text-cyan-300 border border-cyan-400/30">
                        WhatsApp Hub
                      </span>
                    </div>
                    <p className="text-xs text-blue-200 flex items-center gap-1.5 mt-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      Online 24 Jam • Respons Cepat WhatsApp
                    </p>
                  </div>
                </div>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-full p-2 text-white/80 hover:text-white hover:bg-white/10 transition"
                  aria-label="Tutup Dialog Anty"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-5 overflow-y-auto flex-1 text-slate-700 text-sm">
              {/* Dialogue Greeting Box */}
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200">
                <div className="flex-shrink-0 mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">
                    Sapaan Anty
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 font-medium">
                    {contextInfo.speech}
                  </p>
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-blue-950 mb-2.5 flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-amber-500" />
                  Pilih Kebutuhan Anda (1-Klik ke WhatsApp)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {quickActions.map((qa) => {
                    const Icon = qa.icon;
                    return (
                      <button
                        key={qa.id}
                        type="button"
                        onClick={() => handleSendToWhatsApp(qa.message)}
                        className="group flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-left transition-all hover:scale-[1.01]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 group-hover:bg-blue-700 group-hover:text-white transition">
                            <Icon className="h-4 w-4" />
                          </div>
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {qa.label}
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-blue-700 shrink-0 transition" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Message Input Form */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <label
                  htmlFor="wa-custom-msg"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  Atau Ketik Pertanyaan Khusus Anda:
                </label>
                <textarea
                  id="wa-custom-msg"
                  rows={3}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder={`Tulis pertanyaan Anda di sini... (cth: "Halo Anty, mau tanya sewa sound 5000 watt...")`}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 p-3 text-xs text-slate-900 placeholder-slate-400 outline-none transition resize-none"
                />
              </div>

              {/* Trust Badges */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-100">
                  <div className="text-[10px] text-slate-500">Tiket Ber-QR</div>
                  <div className="text-xs font-bold text-blue-700">Anti-Duplikasi</div>
                </div>
                <div className="p-2 rounded-lg bg-red-50/60 border border-red-100">
                  <div className="text-[10px] text-slate-500">Payment Gateway</div>
                  <div className="text-xs font-bold text-blue-700">QRIS & E-Wallet</div>
                </div>
                <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-100">
                  <div className="text-[10px] text-slate-500">Vendor Terpercaya</div>
                  <div className="text-xs font-bold text-emerald-600">Cetas Production</div>
                </div>
              </div>
            </div>

            {/* Footer / WhatsApp Submit CTA */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="text-[11px] text-slate-500 hidden sm:block">
                Nomor CS: <span className="font-mono font-bold text-slate-700">0815-8468-2345</span>
              </div>

              <button
                type="button"
                onClick={() => handleSendToWhatsApp()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs px-6 py-3 shadow-md shadow-emerald-500/20 transition transform active:scale-95"
              >
                <MessageCircle className="h-4 w-4 fill-white" />
                Buka WhatsApp Cetas
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
