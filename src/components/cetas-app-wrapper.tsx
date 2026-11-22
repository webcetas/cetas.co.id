"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { MascotWhatsAppWidget } from "@/components/mascot-whatsapp-widget";
import { MobileBottomDock } from "@/components/mobile-bottom-dock";
import { CetasLoginModal } from "@/components/opening/cetas-login-modal";
import { CetasPreloader } from "@/components/opening/cetas-preloader";

/**
 * Saklar Utama Mode Maintenance CETAS
 * Default: true (aktif) sesuai instruksi "matikan website cetas dengan tulisan Maintence"
 * Admin panel (/admin) dan endpoint API (/api) tetap dapat diakses oleh staf.
 */
export const IS_MAINTENANCE_ACTIVE =
  process.env.NEXT_PUBLIC_MAINTENANCE_MODE !== "false";

export function CetasAppWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (IS_MAINTENANCE_ACTIVE) {
    // Izinkan akses staf ke /admin dan endpoint sistem /api
    const isAdminOrApiRoute =
      mounted &&
      (pathname?.startsWith("/admin") ||
        pathname?.startsWith("/api") ||
        pathname?.startsWith("/scanner"));

    if (!isAdminOrApiRoute) {
      return <MaintenanceScreen />;
    }
  }

  // Tampilan Normal Website CETAS
  return (
    <>
      <CetasPreloader />
      <Navbar />
      <main className="flex-1 pb-24 md:pb-0">{children}</main>
      <Footer />
      <CetasLoginModal />
      <MascotWhatsAppWidget />
      <MobileBottomDock />
    </>
  );
}
