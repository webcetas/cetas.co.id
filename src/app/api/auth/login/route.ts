import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/auth";
import { getStaffStore } from "@/lib/cetas-store";
import { INITIAL_STAFF_ACCOUNTS } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawUsername = String(body.username || "").trim().toLowerCase();
    const rawUsernameNoSpace = rawUsername.replace(/\s+/g, "");
    const pin = String(body.pin || "").trim();

    if (!rawUsername || !pin) {
      return NextResponse.json(
        { error: "Username/Email dan PIN/Password wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Ambil daftar staf resmi dari database CetasStore
    let staffList = await getStaffStore();
    if (!Array.isArray(staffList) || staffList.length === 0) {
      staffList = [...INITIAL_STAFF_ACCOUNTS];
    }

    // Cari akun yang cocok di staff store
    const matchedStaff = staffList.find((s: any) => {
      const email = (s.email || "").toLowerCase().trim();
      const emailPrefix = email.split("@")[0];
      const name = (s.name || "").toLowerCase().trim();
      const nameNoSpace = name.replace(/\s+/g, "");

      return (
        email === rawUsername ||
        emailPrefix === rawUsername ||
        name === rawUsername ||
        nameNoSpace === rawUsernameNoSpace ||
        (rawUsername === "admin" && (email === "cetasgrup@gmail.com" || s.role === "SUPER_ADMIN")) ||
        (rawUsername === "reza" && email === "cetasgrup@gmail.com")
      );
    });

    // 2. Cari di database User (Postgres)
    const candidateUsernames = [
      rawUsername,
      matchedStaff?.email?.toLowerCase()?.trim(),
      `${rawUsername}@cetas.co.id`,
    ].filter(Boolean) as string[];

    let user = await db.user.findFirst({
      where: {
        username: { in: candidateUsernames },
      },
    });

    // 3. Root Super Admin Recovery Fallback (HANYA untuk cetasgrup@gmail.com)
    if (!user && !matchedStaff) {
      if (rawUsername === "cetasgrup@gmail.com" || rawUsername === "superadmin") {
        user = await db.user.upsert({
          where: { username: "cetasgrup@gmail.com" },
          create: {
            name: "SUPER ADMIN CETAS",
            username: "cetasgrup@gmail.com",
            pinHash: "Ponatun21!", // Real password
            role: "SUPER_ADMIN",
            status: "ACTIVE",
          },
          update: { role: "SUPER_ADMIN", status: "ACTIVE", pinHash: "Ponatun21!" },
        });
      }
    }

    // 4. Jika akun TIDAK ditemukan di staff store maupun di tabel User: TOLAK!
    if (!matchedStaff && !user) {
      return NextResponse.json(
        { error: "Akun tidak terdaftar atau telah dinonaktifkan/dihapus oleh Admin." },
        { status: 401 }
      );
    }

    // Jika user dinonaktifkan di tabel User: TOLAK!
    if (user && user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Akun telah dinonaktifkan atau dihapus oleh Admin." },
        { status: 401 }
      );
    }

    // 5. Verifikasi Password Real (Langsung Tanpa Hash)
    const isRootAccount =
      rawUsername === "cetasgrup@gmail.com" ||
      user?.username === "cetasgrup@gmail.com" ||
      matchedStaff?.email?.toLowerCase()?.trim() === "cetasgrup@gmail.com";

    const isPasswordValid =
      (matchedStaff && matchedStaff.password === pin) ||
      (user && user.pinHash === pin) ||
      (isRootAccount && (pin === "Ponatun21!" || pin === "211226"));

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Username atau Password/PIN salah." },
        { status: 401 }
      );
    }

    // 6. Sinkronisasi session user ke database User jika akun dari matchedStaff
    const effectiveEmail = matchedStaff?.email?.toLowerCase()?.trim() || user?.username || rawUsername;
    const effectiveName = matchedStaff?.name || user?.name || "Petugas Cetas";
    const effectiveRole = matchedStaff?.role || user?.role || "SUPER_ADMIN";
    const realPassword = matchedStaff?.password || pin;

    if (!user) {
      try {
        user = await db.user.create({
          data: {
            name: effectiveName,
            username: effectiveEmail,
            pinHash: realPassword, // Simpan password real langsung
            role: effectiveRole,
            status: "ACTIVE",
          },
        });
      } catch {
        user = await db.user.findFirst({
          where: { username: effectiveEmail },
        });
      }
    } else {
      // Pastikan pinHash di tabel User selalu terisi password real
      if (user.pinHash !== realPassword || user.status !== "ACTIVE") {
        try {
          user = await db.user.update({
            where: { id: user.id },
            data: {
              name: effectiveName,
              pinHash: realPassword,
              status: "ACTIVE",
            },
          });
        } catch {}
      }
    }

    if (!user) {
      return NextResponse.json(
        { error: "Gagal memvalidasi sesi akun." },
        { status: 500 }
      );
    }

    // 7. Buat JWT Session Token
    const token = await createSessionToken({
      id: user.id,
      role: user.role,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      role: user.role,
      name: user.name,
      username: user.username,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    });

    const forwardedProto = req.headers.get("x-forwarded-proto");
    const requestProtocol = forwardedProto
      ? forwardedProto.split(",")[0].trim()
      : new URL(req.url).protocol.replace(":", "");

    const isHttps = requestProtocol === "https";
    const isRemember = Boolean(body.rememberMe);
    const cookieMaxAge = isRemember ? 60 * 60 * 24 * 30 : 60 * 60 * 24; // 30 hari vs 24 jam

    response.cookies.set("cetas_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: cookieMaxAge,
    });

    return response;
  } catch (err: any) {
    console.error("[POST /api/auth/login] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal pada server saat login." },
      { status: 500 }
    );
  }
}
