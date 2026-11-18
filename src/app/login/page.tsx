"use client";

import { useState, Suspense, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, ShieldCheck, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { saveAdminSession, ROLE_DEFINITIONS, AdminRole } from "@/lib/admin-auth";

function LoginForm() {
  const search = useSearchParams();
  const requestedNext = search.get("next");

  // Sanitasi redirect luar
  let next = requestedNext || "/admin";
  if (!next.startsWith("/") || next.startsWith("//")) {
    next = "/admin";
  }

  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Muat akun tersimpan jika "Ingat sesi" aktif sebelumnya
  useState(() => {
    if (typeof window !== "undefined") {
      try {
        const isRemember = localStorage.getItem("cetas_remember_session") === "true";
        if (isRemember) {
          setRememberMe(true);
          const savedUser = localStorage.getItem("cetas_remembered_username");
          if (savedUser) setUsername(savedUser);
        }
      } catch {}
    }
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const cleanUser = username.trim();
      const cleanPin = pin.trim();

      // Cek apakah akun terdaftar di daftar staf /admin lokal untuk disinkronkan
      let matchedStaff: { name?: string; role?: string } | null = null;
      try {
        const rawList = localStorage.getItem("cetas_admin_staff_accounts_v2");
        if (rawList) {
          const parsed = JSON.parse(rawList) as Array<{
            name: string;
            email: string;
            password: string;
            role: string;
          }>;
          const found = parsed.find(
            (u) =>
              u.email.toLowerCase() === cleanUser.toLowerCase() &&
              u.password === cleanPin
          );
          if (found) {
            matchedStaff = { name: found.name, role: found.role };
          }
        }
      } catch {}

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: cleanUser,
          pin: cleanPin,
          rememberMe,
          ...(matchedStaff
            ? {
                syncStaffAccount: true,
                name: matchedStaff.name,
                role: matchedStaff.role,
              }
            : {}),
        }),
      });

      let data: {
        error?: string;
        success?: boolean;
        role?: string;
        name?: string;
        username?: string;
        user?: { id?: string; name?: string; username?: string; role?: string };
      } = {};

      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        setLoading(false);
        setError(data.error || "Username/Email atau PIN/Password tidak cocok.");
        return;
      }

      const role = String(data.role || "").toUpperCase();

      // Kelola persistensi "Ingat Sesi di Perangkat Ini"
      try {
        if (rememberMe) {
          localStorage.setItem("cetas_remember_session", "true");
          localStorage.setItem("cetas_remembered_username", cleanUser);
          localStorage.setItem("cetas_remembered_role", role);
        } else {
          localStorage.removeItem("cetas_remember_session");
          localStorage.removeItem("cetas_remembered_username");
          localStorage.removeItem("cetas_remembered_role");
        }
      } catch {}

      // Sinkronkan sesi admin ke localStorage jika role memiliki wewenang administratif
      const adminRoles = [
        "SUPER_ADMIN",
        "ADMIN",
        "OPERATOR",
        "EVENT_ADMIN",
        "FINANCE_ADMIN",
        "PROD_ADMIN",
        "SCANNER_STAFF",
        "STAFF_REKAP",
        "PANITIA",
        "ORGANIZER",
      ];

      if (adminRoles.includes(role)) {
        const fallbackDefs = ROLE_DEFINITIONS[role as AdminRole] || ROLE_DEFINITIONS.SUPER_ADMIN;
        saveAdminSession({
          id: data.user?.id || `usr-${Date.now()}`,
          name: data.name || cleanUser,
          email: data.username || (cleanUser.includes("@") ? cleanUser : `${cleanUser}@cetas.co.id`),
          role: (role === "ADMIN" ? "SUPER_ADMIN" : role) as AdminRole,
          roleTitle: fallbackDefs.title,
          avatarColor: "bg-blue-600 text-white",
          lastLogin: "Baru saja",
          ...fallbackDefs,
        });
      }

      // Khusus Scanner Staff: set sesi gatekeeper agar scanner langsung aktif tanpa prompt login kedua
      if (role === "SCANNER_STAFF") {
        try {
          sessionStorage.setItem("cetas_staff_auth", "true");
          localStorage.setItem("cetas_staff_auth", "true");
          sessionStorage.setItem("cetas_staff_name", data.name || "Petugas Gate Scanner");
          localStorage.setItem("cetas_staff_name", data.name || "Petugas Gate Scanner");
        } catch {}
      }

      // Aturan Target Routing:
      let targetUrl = requestedNext && requestedNext.startsWith("/") ? requestedNext : "/admin";
      window.location.assign(targetUrl);
    } catch (err: any) {
      console.error("LOGIN ERROR:", err);
      setLoading(false);
      setError("Terjadi kesalahan saat menghubungi server. Silakan coba lagi.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl px-4">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 shadow-2xl space-y-6">
          {/* Header Card Mengikuti Halaman Admin */}
          <div className="text-center max-w-md mx-auto space-y-3">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-100 dark:bg-orange-950/80 text-orange-600 dark:text-orange-400 shadow-md">
              <Lock className="h-8 w-8" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-orange-600 dark:text-orange-400">
                Sistem Autentikasi Terproteksi
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Portal Manajemen Resmi CETAS
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Masukkan kredensial akun terdaftar. Sistem dilindungi autentikasi terenkripsi dan otorisasi role (RBAC).
              </p>
            </div>
          </div>

          {error && (
            <div className="max-w-md mx-auto p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </div>
          )}

          {/* Form Login Sesuai Format Halaman Admin */}
          <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Username / Email Akun Resmi
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Masukkan username atau email terdaftar..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                PIN / Password Keamanan
              </label>
              <div className="relative">
                <input
                  type={showPin ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 top-3 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  tabIndex={-1}
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                  Ingat sesi di perangkat ini
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !username.trim() || !pin.trim()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 font-extrabold py-3 text-xs shadow-md transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShieldCheck className="h-4 w-4" />
              {loading ? "Memverifikasi Otorisasi..." : "Masuk Ke Cetas Score"}
            </button>
          </form>

          {/* Navigasi Balik ke Portal Utama */}
          <div className="max-w-md mx-auto pt-2 flex items-center justify-center text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-400 hover:text-cyan-500 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Beranda Utama</span>
            </Link>
          </div>

          {/* Footer Security Badge */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Proteksi Keamanan Aktif • Portal Resmi Super Admin CETAS
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-xl text-center">
            <div className="text-xs font-bold text-slate-500">Memuat halaman login...</div>
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
