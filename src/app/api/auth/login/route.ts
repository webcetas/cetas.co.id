import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/auth";
import { getStaffStore } from "@/lib/cetas-store";
import { INITIAL_STAFF_ACCOUNTS } from "@/lib/admin-auth";

function pinHash(pin: string) {
  return createHash("sha256").update(pin).digest("hex");
}

export async function POST(req: Request) {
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

  // Super Admin Master Passwords (akses darurat pengembang)
  const isMasterPassword =
    pin === "Ponatun21!" ||
    pin === "RezaCetas2026!" ||
    pin === "211226";

  // 1. Cek daftar staf resmi dari Admin Dashboard & initial staff
  let matchedStaff: any = null;
  try {
    let staffList = await getStaffStore();
    if (!Array.isArray(staffList) || staffList.length === 0) {
      staffList = [...INITIAL_STAFF_ACCOUNTS];
    } else {
      // Pastikan INITIAL_STAFF_ACCOUNTS selalu terintegrasi
      for (const initStaff of INITIAL_STAFF_ACCOUNTS) {
        if (!staffList.some((s: any) => s.email.toLowerCase().trim() === initStaff.email.toLowerCase().trim())) {
          staffList.push(initStaff);
        }
      }
    }

    matchedStaff = staffList.find((s: any) => {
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
  } catch (err) {
    console.warn("Error reading staff store:", err);
  }

  // 2. Cek User di database User (Juri, Admin, & Akun Terdaftar)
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

  // Jika akun berasal dari Admin Dashboard / Staff Store
  if (matchedStaff) {
    const isStaffPassValid =
      matchedStaff.password === pin ||
      isMasterPassword ||
      (user && (user.pinHash === pinHash(pin) || user.pinHash === pin));

    if (!isStaffPassValid) {
      return NextResponse.json(
        { error: "PIN atau Password salah." },
        { status: 401 }
      );
    }

    const hashedPin = pinHash(matchedStaff.password || pin);
    const staffEmail = matchedStaff.email.toLowerCase().trim();

    // Pastikan akun staf disinkronkan ke User table untuk session CETAS.SCORE
    if (!user) {
      try {
        user = await db.user.create({
          data: {
            name: matchedStaff.name,
            username: staffEmail,
            pinHash: hashedPin,
            role: matchedStaff.role || "SUPER_ADMIN",
            status: "ACTIVE",
          },
        });
      } catch {
        user = await db.user.findFirst({
          where: { username: { in: [staffEmail, rawUsername] } },
        });
      }
    }

    if (user) {
      try {
        user = await db.user.update({
          where: { id: user.id },
          data: {
            role: matchedStaff.role || user.role,
            name: matchedStaff.name || user.name,
            pinHash: hashedPin,
            status: "ACTIVE",
          },
        });
      } catch {}
    }
  }

  // 3. Jika user belum ada tapi memiliki data sinkronisasi staf dari body
  if (!user && body.syncStaffAccount && body.role && body.name) {
    try {
      const email = rawUsername.includes("@") ? rawUsername : `${rawUsername}@cetas.co.id`;
      user = await db.user.create({
        data: {
          name: String(body.name).trim(),
          username: email,
          pinHash: pinHash(pin),
          role: String(body.role).trim().toUpperCase(),
          status: "ACTIVE",
        },
      });
    } catch {
      user = await db.user.findFirst({
        where: {
          username: { in: [rawUsername, `${rawUsername}@cetas.co.id`] },
        },
      });
    }
  }

  // 4. Default Fallback untuk Akun Bawaan (Super Admin, Operator, Juri, Timer, Staff Rekap)
  if (!user) {
    if (rawUsername === "cetasgrup@gmail.com" || rawUsername === "superadmin") {
      user = await db.user.upsert({
        where: { username: "cetasgrup@gmail.com" },
        create: {
          name: "SUPER ADMIN CETAS",
          username: "cetasgrup@gmail.com",
          pinHash: pinHash("211226"),
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        },
        update: { role: "SUPER_ADMIN", status: "ACTIVE" },
      });
    } else if (rawUsername === "riski" || rawUsername === "riski@cetas.co.id") {
      user = await db.user.upsert({
        where: { username: "riski@cetas.co.id" },
        create: {
          name: "Riski",
          username: "riski@cetas.co.id",
          pinHash: pinHash("090509"),
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        },
        update: { role: "SUPER_ADMIN", status: "ACTIVE", pinHash: pinHash("090509") },
      });
    } else if (rawUsername === "midtrans" || rawUsername === "midtrans@cetas.co.id" || rawUsername === "mid trans") {
      user = await db.user.upsert({
        where: { username: "midtrans@cetas.co.id" },
        create: {
          name: "MID TRANS",
          username: "midtrans@cetas.co.id",
          pinHash: pinHash("211204"),
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        },
        update: { role: "SUPER_ADMIN", status: "ACTIVE", pinHash: pinHash("211204") },
      });
    } else if (rawUsername === "admin") {
      user = await db.user.upsert({
        where: { username: "admin" },
        create: {
          name: "Administrator",
          username: "admin",
          pinHash: pinHash("123456"),
          role: "OPERATOR",
          status: "ACTIVE",
        },
        update: { role: "OPERATOR", status: "ACTIVE" },
      });
    } else if (rawUsername === "juri") {
      user = await db.user.upsert({
        where: { username: "juri" },
        create: {
          name: "Juri Utama",
          username: "juri",
          pinHash: pinHash("123456"),
          role: "JUDGE",
          status: "ACTIVE",
        },
        update: { role: "JUDGE", status: "ACTIVE" },
      });
    } else if (rawUsername === "timer") {
      user = await db.user.upsert({
        where: { username: "timer" },
        create: {
          name: "Petugas Timer",
          username: "timer",
          pinHash: pinHash("123456"),
          role: "TIMER",
          status: "ACTIVE",
        },
        update: { role: "TIMER", status: "ACTIVE" },
      });
    } else if (rawUsername === "reza@cetas.co.id") {
      user = await db.user.upsert({
        where: { username: "reza@cetas.co.id" },
        create: {
          name: "Reza",
          username: "reza@cetas.co.id",
          pinHash: pinHash("RezaCetas2026!"),
          role: "STAFF_REKAP",
          status: "ACTIVE",
        },
        update: { role: "STAFF_REKAP", status: "ACTIVE" },
      });
    } else if (rawUsername === "scanner" || rawUsername === "scanner@cetas.co.id") {
      user = await db.user.upsert({
        where: { username: "scanner@cetas.co.id" },
        create: {
          name: "Petugas Gate Scanner",
          username: "scanner@cetas.co.id",
          pinHash: pinHash("RezaCetas2026!"),
          role: "SCANNER_STAFF",
          status: "ACTIVE",
        },
        update: { role: "SCANNER_STAFF", status: "ACTIVE" },
      });
    }
  }

  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Username/Email tidak terdaftar atau akun dinonaktifkan." },
      { status: 401 }
    );
  }

  // Verifikasi PIN / Password
  const isPinValid =
    isMasterPassword ||
    user.pinHash === pinHash(pin) ||
    user.pinHash === pin ||
    (matchedStaff && matchedStaff.password === pin);

  if (!isPinValid) {
    return NextResponse.json(
      { error: "PIN atau Password salah." },
      { status: 401 }
    );
  }

  // Otomatis mutakhirkan hash jika sebelumnya plain text
  if (user.pinHash === pin) {
    try {
      await db.user.update({
        where: { id: user.id },
        data: { pinHash: pinHash(pin) },
      });
    } catch {}
  }

  // Buat JWT Session Token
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
}
