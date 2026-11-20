"use client";

import { useState, useEffect } from "react";
import { formatRupiah } from "@/lib/utils";
import {
  ShieldCheck,
  CheckCircle2,
  X,
  ArrowRight,
  Clock,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Wallet,
} from "lucide-react";
import { playVoteNotificationSound } from "@/lib/sound";

export interface DanaPaymentModalProps {
  isOpen: boolean;
  orderNumber: string;
  grossAmount: number;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  paymentUrl?: string;
  deepLinkUrl?: string;
  qrDataUrl?: string;
  qrContent?: string;
  orderType?: string;
  description?: string;
  items?: Array<{ name: string; price: number; quantity: number }>;
  successTitle?: string;
  successSubtitle?: string;
  onSuccess?: (verifiedTickets?: any[]) => void;
  onPaymentSuccess?: () => void;
  onClose: () => void;
}

export function DanaPaymentModal({
  isOpen,
  orderNumber,
  grossAmount,
  customerName,
  paymentUrl,
  deepLinkUrl,
  successTitle,
  successSubtitle,
  onSuccess,
  onPaymentSuccess,
  onClose,
}: DanaPaymentModalProps) {
  const [isSuccessView, setIsSuccessView] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60 * 60); // 60 menit
  const [isSimulating, setIsSimulating] = useState(false);
  const [hasNotifiedSuccess, setHasNotifiedSuccess] = useState(false);

  const notifySuccess = () => {
    if (hasNotifiedSuccess) return;
    setHasNotifiedSuccess(true);
    if (onSuccess) onSuccess();
    if (onPaymentSuccess) onPaymentSuccess();
  };

  useEffect(() => {
    if (isOpen) {
      setTimeLeft(60 * 60);
      setIsSuccessView(false);
      setHasNotifiedSuccess(false);
    }
  }, [isOpen]);

  // Countdown timer 60 menit
  useEffect(() => {
    if (!isOpen || isSuccessView || timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(timer);
  }, [isOpen, isSuccessView, timeLeft]);

  // Polling otomatis setiap 3 detik untuk mendeteksi settlement dari Webhook Finish Notify DANA
  useEffect(() => {
    if (!isOpen || !orderNumber) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${orderNumber}/status`);
        if (res.ok) {
          const data = await res.json();
          if (data?.paymentStatus === "PAID" && data?.isPaid === true) {
            setIsSuccessView(true);
            try {
              playVoteNotificationSound();
            } catch {}
            notifySuccess();
          }
        }
      } catch {
        // silent polling error
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen, orderNumber, hasNotifiedSuccess]);

  if (!isOpen) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  const handleCheckStatus = async () => {
    if (!orderNumber || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await fetch(`/api/orders/${orderNumber}/status`);
      if (res.ok) {
        const data = await res.json();
        if (data?.paymentStatus === "PAID" && data?.isPaid === true) {
          setIsSuccessView(true);
          try {
            playVoteNotificationSound();
          } catch {}
          notifySuccess();
          return;
        }
      }
      alert("Pembayaran belum terdeteksi. Silakan selesaikan pembayaran di aplikasi DANA Anda.");
    } catch {
      alert("Gagal memeriksa status pembayaran. Pastikan koneksi internet stabil.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleOpenDanaApp = () => {
    if (deepLinkUrl) {
      window.location.href = deepLinkUrl;
    } else if (paymentUrl) {
      window.open(paymentUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleOpenDanaWeb = () => {
    if (paymentUrl) {
      window.open(paymentUrl, "_blank", "noopener,noreferrer");
    } else if (deepLinkUrl) {
      window.location.href = deepLinkUrl;
    }
  };

  // Fitur simulasi settlement instan untuk pengujian lokal / sandbox
  const handleSimulateDanaSuccess = async () => {
    if (isSimulating || !orderNumber) return;
    setIsSimulating(true);
    try {
      const res = await fetch("/api/webhooks/dana", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-signature": `MOCK_DANA_${Date.now()}`,
          "x-timestamp": new Date().toISOString(),
          "x-partner-id": "216620000000000000001",
          "x-external-id": `TEST-${Date.now()}`,
        },
        body: JSON.stringify({
          originalPartnerReferenceNo: orderNumber,
          originalReferenceNo: `DANA-TX-${Date.now()}`,
          latestTransactionStatus: "SUCCESS",
          amount: {
            value: `${grossAmount.toFixed(2)}`,
            currency: "IDR",
          },
        }),
      });

      if (res.ok) {
        setIsSuccessView(true);
        try {
          playVoteNotificationSound();
        } catch {}
        notifySuccess();
      } else {
        alert("Simulasi pembayaran belum berhasil diproses.");
      }
    } catch {
      alert("Gagal menghubungi server webhook DANA.");
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 overflow-y-auto p-4 sm:p-6 flex justify-center items-center animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden flex flex-col relative">
        {/* Top Gradient Banner - Official DANA Blue */}
        <div className="bg-gradient-to-r from-[#118EEA] to-[#0C78CA] p-5 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center font-black text-[#118EEA] text-lg shadow-md tracking-tighter">
              D
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-widest font-extrabold text-blue-100 block">
                Official Payment Gateway
              </span>
              <h2 className="text-base font-black tracking-tight flex items-center gap-1.5">
                DANA Widget
                <span className="bg-emerald-400/20 text-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/40">
                  SNAP BI
                </span>
              </h2>
            </div>
          </div>

          <div className="flex justify-between items-end mt-4 pt-3 border-t border-white/15">
            <div>
              <span className="text-[11px] text-blue-100 block">Total Tagihan</span>
              <span className="text-2xl font-black font-mono tracking-tight">
                {formatRupiah(grossAmount)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-blue-100 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3" /> Batas Bayar
              </span>
              <span className="font-mono font-bold text-sm bg-white/20 px-2 py-0.5 rounded-lg inline-block mt-0.5">
                {formattedTime}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {isSuccessView ? (
            <div className="text-center py-6 space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-lg">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  {successTitle || "Pembayaran Berhasil!"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-xs mx-auto">
                  {successSubtitle ||
                    "Transaksi Anda telah diverifikasi otomatis oleh DANA Payment Gateway dan langsung tersinkronisasi."}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-left space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>No. Pesanan</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {orderNumber}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Metode</span>
                  <span className="font-bold text-[#118EEA]">DANA Widget E-Wallet</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Status</span>
                  <span className="font-bold text-emerald-600">LUNAS (PAID)</span>
                </div>
              </div>

              <button
                onClick={() => {
                  if (onPaymentSuccess) onPaymentSuccess();
                  if (onSuccess) onSuccess();
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition"
              >
                <span>Lihat Hasil & Selesai</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Order Info Card */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {orderNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pemesan:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {customerName || "Customer"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Metode Bayar:</span>
                  <span className="font-bold text-[#118EEA] flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" /> DANA Saldo / Debit
                  </span>
                </div>
              </div>

              {/* Instructions */}
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400 bg-blue-50/60 dark:bg-blue-950/20 p-3.5 rounded-2xl border border-blue-200/60 dark:border-blue-800/40">
                <div className="font-black text-[#118EEA] text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" /> Cara Bayar Mudah:
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px]">
                  <li>Klik tombol <strong>Buka Aplikasi DANA</strong> di bawah ini.</li>
                  <li>Konfirmasi nominal pembayaran & masukkan PIN DANA Anda.</li>
                  <li>Setelah sukses, halaman ini akan otomatis terupdate.</li>
                </ol>
              </div>

              {/* Primary Action Button: Open DANA App */}
              <button
                onClick={handleOpenDanaApp}
                className="w-full py-3.5 rounded-2xl bg-[#118EEA] hover:bg-[#0c78ca] text-white font-extrabold text-sm shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition active:scale-[0.99]"
              >
                <Smartphone className="w-4 h-4" />
                <span>Buka Aplikasi DANA</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </button>

              {/* Secondary Action: DANA Web Checkout */}
              <button
                onClick={handleOpenDanaWeb}
                className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <span>Bayar di Browser (DANA Web Widget)</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </button>

              {/* Status Polling Check Button */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCheckStatus}
                  disabled={isCheckingStatus}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? "animate-spin text-[#118EEA]" : ""}`} />
                  <span>{isCheckingStatus ? "Mengecek..." : "Cek Status Lunas"}</span>
                </button>

                {/* Tombol Sandbox / Test Verifikasi Langsung */}
                <button
                  type="button"
                  onClick={handleSimulateDanaSuccess}
                  disabled={isSimulating}
                  title="Simulasi Pembayaran Berhasil (Testing/Sandbox)"
                  className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 font-bold text-[11px] transition"
                >
                  {isSimulating ? "..." : "✓ Test Bayar"}
                </button>
              </div>

              {/* Security Badge */}
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#118EEA]" />
                <span>Terhubung Resmi ke Server DANA Indonesia (SNAP BI)</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
