"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  MapPin,
  Clock,
  Ticket,
  Vote,
  UserPlus,
  Trophy,
  Award,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Users,
  Search,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Download,
  Printer,
  QrCode as QrIcon,
  Flame,
  Medal,
  FileText,
  School,
  GraduationCap,
  Layers,
  Check,
  AlertCircle,
  HelpCircle,
  Share2,
  Copy,
  Globe,
  Home,
  MessageCircle,
  RefreshCw,
  LogIn,
} from "lucide-react";
import { formatRupiah, formatDate } from "@/lib/utils";
import { DanaPaymentModal } from "@/components/dana-payment-modal";
import { EventBgmPlayer } from "@/components/event-bgm-player";
import { playVoteNotificationSound } from "@/lib/sound";
import { getEventTheme } from "@/lib/event-theme";
import { createTicketQRString, generateQRCodeDataUrl } from "@/lib/ticket-security";
import {
  UnifiedEvent,
  ManualLeaderboardEntry,
  DEFAULT_MASCOT_URL,
  getStoredEvents,
  saveStoredEvents,
  getEffectiveRegistrationCategories,
} from "@/lib/events-unified-data";
import {
  EventVotingConfig,
  VoteCategory,
  VoteCandidate,
  getStoredEventVotings,
  saveStoredEventVotings,
} from "@/lib/vote-unified-data";
import { getEventWorldTheme } from "@/lib/event-world-themes";
import { EventWorldCenterpiece } from "@/components/event-world-centerpiece";
import { EventWorldEntrance } from "@/components/event-world-entrance";

interface EventMicrositePortalProps {
  identifier: string; // Bisa ID event (ev-384054), slug (baravos), atau nama
}

export function EventMicrositePortal({ identifier }: EventMicrositePortalProps) {
  const searchParams = useSearchParams();
  const queryTab = searchParams?.get("tab")?.toLowerCase();

  // Active tab: home (overview), vote, tickets, register, leaderboard, coach (portal pelatih), info
  const [activeTab, setActiveTab] = useState<"home" | "vote" | "tickets" | "register" | "leaderboard" | "coach" | "info">("home");
  const [eventData, setEventData] = useState<UnifiedEvent | null>(null);
  const [votingData, setVotingData] = useState<EventVotingConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [hasEnteredWorld, setHasEnteredWorld] = useState(false);

  // Countdown timer state
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Voting state (default pilih tingkat pertama agar terisolasi per-tingkat)
  const [selectedCategory, setSelectedCategory] = useState<string>("FIRST");
  const [voteSearch, setVoteSearch] = useState("");
  const [votingModalCandidate, setVotingModalCandidate] = useState<VoteCandidate | null>(null);
  const [voteAmount, setVoteAmount] = useState<number>(1);
  const [voterName, setVoterName] = useState("");
  const [voterWhatsapp, setVoterWhatsapp] = useState("");

  // Ticketing state
  const [selectedTierId, setSelectedTierId] = useState<string>("");
  const [ticketQty, setTicketQty] = useState<number>(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [isProcessingTicket, setIsProcessingTicket] = useState(false);
  const [purchasedTicket, setPurchasedTicket] = useState<{
    ticketCode: string;
    tierName: string;
    qrDataUrl: string;
    buyerName: string;
  } | null>(null);

  // Auto-fill buyer details if user is logged in
  useEffect(() => {
    if (activeTab === "tickets") {
      try {
        const adminSessionStr = localStorage.getItem("cetas_admin_session");
        if (adminSessionStr) {
          const admin = JSON.parse(adminSessionStr);
          if (admin?.name && !buyerName) setBuyerName(admin.name);
          if (admin?.email && !buyerEmail) setBuyerEmail(admin.email);
        }
        const coachAuthStr = localStorage.getItem("cetas_coach_auth");
        if (coachAuthStr) {
          const coach = JSON.parse(coachAuthStr);
          if (coach?.coachName && !buyerName) setBuyerName(coach.coachName);
          if (coach?.coachPhone && !buyerPhone) setBuyerPhone(coach.coachPhone);
        }
      } catch {}
    }
  }, [activeTab]);

  // Registration state
  const [regTeamName, setRegTeamName] = useState("");
  const [regSchool, setRegSchool] = useState("");
  const [regLevel, setRegLevel] = useState("SMA");
  const [regLeaderName, setRegLeaderName] = useState("");
  const [regWhatsapp, setRegWhatsapp] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPaymentScheme, setRegPaymentScheme] = useState<"LUNAS" | "DP">("LUNAS");
  const [registeredSuccess, setRegisteredSuccess] = useState<{
    regId: string;
    teamName: string;
    school: string;
    amountPaid: number;
  } | null>(null);

  // Leaderboard filter (default pilih tingkat pertama agar terisolasi per-tingkat)
  const [leaderboardCategoryFilter, setLeaderboardCategoryFilter] = useState("FIRST");

  // DOKU Checkout Modal State
  const [checkoutModal, setCheckoutModal] = useState<{
    isOpen: boolean;
    orderType: "VOTE" | "TICKET" | "REGISTRATION";
    orderNumber: string;
    grossAmount: number;
    description: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    paymentUrl?: string;
    items?: { id: string; name: string; price: number; quantity: number }[];
  }>({
    isOpen: false,
    orderType: "TICKET",
    orderNumber: "",
    grossAmount: 0,
    description: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    paymentUrl: undefined,
  });
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);

  // Sync initial tab from query parameter
  useEffect(() => {
    if (queryTab) {
      if (["home", "vote", "tickets", "register", "leaderboard", "coach", "info"].includes(queryTab)) {
        setActiveTab((queryTab === "info" ? "coach" : queryTab) as any);
      }
    }
  }, [queryTab]);

  // Load Event and Voting Data
  useEffect(() => {
    let isMounted = true;
    const fetchEvent = async () => {
      try {
        const norm = identifier.toLowerCase().trim();
        const res = await fetch("/api/events?fresh=1");
        const data = await res.json();
        let found: UnifiedEvent | undefined;

        if (data.success && Array.isArray(data.events)) {
          found = data.events.find(
            (e: UnifiedEvent) =>
              e.id.toLowerCase() === norm ||
              (e.slug && e.slug.toLowerCase() === norm) ||
              (e.slug && e.slug.toLowerCase().replace(/^lkbb-/, "") === norm) ||
              e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") === norm ||
              e.title.toLowerCase().includes(norm)
          );
        }

        if (!found) {
          const localEvents = getStoredEvents();
          found = localEvents.find(
            (e: UnifiedEvent) =>
              e.id.toLowerCase() === norm ||
              (e.slug && e.slug.toLowerCase() === norm) ||
              (e.slug && e.slug.toLowerCase().replace(/^lkbb-/, "") === norm) ||
              e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") === norm ||
              e.title.toLowerCase().includes(norm)
          );
        }

        if (found && isMounted) {
          setEventData(found);
          if (found.tiers && found.tiers.length > 0) {
            setSelectedTierId(found.tiers[0].id);
          }
          const regCats = getEffectiveRegistrationCategories(found);
          if (regCats.length > 0) {
            setRegLevel(regCats[0].code || "SMP");
          }

          // Fetch voting config for this event with fresh bypass cache
          const vRes = await fetch(`/api/vote?fresh=1&t=${Date.now()}`, { cache: "no-store" });
          const vData = await vRes.json();
          if (vData.success && Array.isArray(vData.eventVotings)) {
            const vFound = vData.eventVotings.find(
              (v: EventVotingConfig) =>
                v.eventId === found!.id ||
                v.eventTitle.toLowerCase().includes(found!.title.toLowerCase())
            );
            if (vFound) setVotingData(vFound);
          }
        }
      } catch (err) {
        console.error("Error loading event microsite:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchEvent();
    return () => {
      isMounted = false;
    };
  }, [identifier]);

  // Countdown timer logic
  useEffect(() => {
    if (!eventData?.date) return;
    const updateCountdown = () => {
      const eventTime = new Date(`${eventData.date}T08:00:00+07:00`).getTime();
      const now = Date.now();
      const diff = eventTime - now;

      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setCountdown({ days, hours, minutes, seconds });
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [eventData?.date]);

  // Event Theme
  const theme = useMemo(() => getEventTheme(eventData?.themePreset), [eventData?.themePreset]);
  const eventSlug = eventData?.slug || identifier.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const subdomainUrl = `https://${eventSlug}.cetas.co.id`;

  const showToast = (msg: string) => {
    setCopiedNotice(msg);
    setTimeout(() => setCopiedNotice(null), 3500);
  };

  const handleCopySubdomain = () => {
    navigator.clipboard?.writeText(subdomainUrl);
    showToast(`✓ Tautan Subdomain '${subdomainUrl}' disalin ke clipboard!`);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `🏆 Portal Resmi ${eventData?.title || "Event"}\n` +
      `Cek jadwal, beli tiket masuk, dukung e-voting dan pantau klasemen juara langsung di:\n${subdomainUrl}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  // Helper untuk mendapatkan harga vote pasti dari kategori induk
  const getCandidatePrice = (cand?: VoteCandidate | null): number => {
    if (!cand) return 2000;
    if (cand.pricePerVote && cand.pricePerVote > 0) return cand.pricePerVote;
    const parentCat = votingData?.categories?.find(
      (c) => c.id === cand.categoryId || c.candidates?.some((x) => x.id === cand.id)
    );
    if (parentCat && parentCat.pricePerVote > 0) return parentCat.pricePerVote;
    return votingData?.categories?.[0]?.pricePerVote || 2000;
  };

  const handleOpenVoteModal = (cand: VoteCandidate) => {
    const resolvedPrice = getCandidatePrice(cand);
    setVotingModalCandidate({
      ...cand,
      pricePerVote: resolvedPrice,
    });
    setVoteAmount(5);
  };

  // DANA Checkout Handlers (Integrated with /api/checkout & DANA Widget Gateway)
  const handleOpenVoteCheckout = async (candidate: VoteCandidate, count: number) => {
    if (!voterName || !voterWhatsapp) {
      alert("Mohon isi Nama Pemilih dan Nomor WhatsApp Anda terlebih dahulu.");
      return;
    }
    const candNumber = candidate.candidateNumber || candidate.number || "";
    const pricePerVote = getCandidatePrice(candidate);
    const totalAmount = count * pricePerVote;
    const cleanPhone = voterWhatsapp.replace(/\D/g, "") || "081234567890";
    const voterEmail = `${cleanPhone}@cetas.co.id`;

    setIsProcessingCheckout(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "VOTE",
          customerName: voterName,
          customerEmail: voterEmail,
          customerPhone: voterWhatsapp,
          items: [
            {
              id: candidate.id,
              name: `Vote #${candNumber} ${candidate.name}`,
              quantity: count,
              price: pricePerVote,
              eventId: eventData?.id || "ev-384054",
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Gagal membuat transaksi vote DANA");
      }

      setCheckoutModal({
        isOpen: true,
        orderType: "VOTE",
        orderNumber: data.orderNumber,
        grossAmount: data.grossAmount || totalAmount,
        paymentUrl: data.paymentUrl,
        description: `E-Voting ${count} Suara untuk #${candNumber} ${candidate.name} (${eventData?.title})`,
        customerName: voterName,
        customerEmail: voterEmail,
        customerPhone: voterWhatsapp,
        items: [
          {
            id: `vote-${candidate.id}`,
            name: `Vote #${candNumber} ${candidate.name}`,
            price: pricePerVote,
            quantity: count,
          },
        ],
      });
    } catch (err: any) {
      alert("Gagal memproses pembayaran voting DANA: " + (err?.message || "Kesalahan jaringan"));
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  const handleOpenTicketCheckout = async () => {
    if (!buyerName || !buyerPhone || !buyerEmail) {
      alert("Mohon lengkapi Nama, Email, dan Nomor WhatsApp pemesan.");
      return;
    }
    const currentTier = eventData?.tiers?.find((t) => t.id === selectedTierId) || eventData?.tiers?.[0];
    const unitPrice = currentTier ? currentTier.price : (eventData?.price || 25000);
    const tierId = currentTier?.id || "tier-1794849175874-1";
    const totalAmount = unitPrice * ticketQty;

    setIsProcessingCheckout(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "TICKET",
          customerName: buyerName,
          customerEmail: buyerEmail,
          customerPhone: buyerPhone,
          items: [
            {
              id: tierId,
              name: `${eventData?.title || "Event"} - ${currentTier?.name || "Tiket Masuk"}`,
              quantity: ticketQty,
              price: unitPrice,
              eventId: eventData?.id || "ev-384054",
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Gagal membuat transaksi tiket DANA");
      }

      setCheckoutModal({
        isOpen: true,
        orderType: "TICKET",
        orderNumber: data.orderNumber,
        grossAmount: data.grossAmount || totalAmount,
        paymentUrl: data.paymentUrl,
        description: `Tiket Masuk ${ticketQty}x ${currentTier?.name || "Reguler"} - ${eventData?.title}`,
        customerName: buyerName,
        customerEmail: buyerEmail,
        customerPhone: buyerPhone,
        items: [
          {
            id: tierId,
            name: `${currentTier?.name || "Tiket Masuk"} (${eventData?.title})`,
            price: unitPrice,
            quantity: ticketQty,
          },
        ],
      });
    } catch (err: any) {
      alert("Gagal memproses pembayaran tiket DANA: " + (err?.message || "Kesalahan jaringan"));
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  // Check if this event has free registration (price = 0, or isFreeRegistration = true, or priceLabel contains "gratis")
  const isFreeRegistration = Boolean(
    eventData &&
      (Number(eventData.price) === 0 ||
        eventData.isFreeRegistration === true ||
        eventData.priceLabel?.toLowerCase().includes("gratis"))
  );
  const registrationPrice = isFreeRegistration ? 0 : Number(eventData?.price) || 0;

  const handleRegistrationSubmit = async () => {
    if (!regTeamName || !regSchool || !regLeaderName || !regWhatsapp) {
      alert("Mohon lengkapi Nama Pleton, Asal Sekolah, Nama Danton/Official, dan No. WhatsApp.");
      return;
    }

    const cleanPhone = regWhatsapp.replace(/\D/g, "") || "081234567890";
    const leaderEmail = regEmail || `${cleanPhone}@cetas.co.id`;

    if (isFreeRegistration) {
      // 100% BEBAS BIAYA (GRATIS) -> Daftarkan langsung ke database tanpa gateway pembayaran
      setIsProcessingCheckout(true);
      try {
        const res = await fetch("/api/attendees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: eventData?.id || "ev-384054",
            eventName: eventData?.title || "LKBB BARAVOS",
            fullName: regTeamName,
            institution: regSchool,
            category: regLevel,
            phone: regWhatsapp,
            email: leaderEmail,
            notes: `Official/Danton: ${regLeaderName} | Pendaftaran Bebas Biaya (100% Gratis)`,
            registrationFeeTotal: 0,
            registrationFeePaid: 0,
            registrationPaymentStatus: "LUNAS",
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Gagal memproses pendaftaran tim.");
        }

        setRegisteredSuccess({
          regId: data.attendee?.id || `reg-${Date.now()}`,
          teamName: regTeamName,
          school: regSchool,
          amountPaid: 0,
        });
      } catch (err: any) {
        alert("Pendaftaran gagal: " + (err?.message || "Kesalahan jaringan"));
      } finally {
        setIsProcessingCheckout(false);
      }
    } else {
      // Event berbayar -> Buka DOKU Checkout
      handleOpenRegistrationCheckout();
    }
  };

  const handleOpenRegistrationCheckout = async () => {
    if (!regTeamName || !regSchool || !regLeaderName || !regWhatsapp) {
      alert("Mohon lengkapi Nama Pleton, Asal Sekolah, Nama Danton/Official, dan No. WhatsApp.");
      return;
    }
    const totalFee = registrationPrice;
    const dpMin = Number(eventData?.minDownPaymentAmount) || Math.round(totalFee / 2);
    const amountToPay = regPaymentScheme === "DP" ? dpMin : totalFee;
    const cleanPhone = regWhatsapp.replace(/\D/g, "") || "081234567890";
    const leaderEmail = regEmail || `${cleanPhone}@cetas.co.id`;

    setIsProcessingCheckout(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "REGISTRATION",
          customerName: regLeaderName,
          customerEmail: leaderEmail,
          customerPhone: regWhatsapp,
          items: [
            {
              id: `reg-${eventData?.id || "event"}`,
              name: `Pendaftaran ${regLevel} (${regPaymentScheme}) - ${regTeamName}`,
              quantity: 1,
              price: amountToPay,
              eventId: eventData?.id || "ev-384054",
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Gagal membuat transaksi pendaftaran DANA");
      }

      setCheckoutModal({
        isOpen: true,
        orderType: "REGISTRATION",
        orderNumber: data.orderNumber,
        grossAmount: data.grossAmount || amountToPay,
        paymentUrl: data.paymentUrl,
        description: `Pendaftaran Tim ${regTeamName} (${regSchool}) - Skema ${regPaymentScheme} [${eventData?.title}]`,
        customerName: regLeaderName,
        customerEmail: leaderEmail,
        customerPhone: regWhatsapp,
        items: [
          {
            id: `reg-${eventData?.id}`,
            name: `Pendaftaran ${regLevel} (${regPaymentScheme}) - ${regTeamName}`,
            price: amountToPay,
            quantity: 1,
          },
        ],
      });
    } catch (err: any) {
      alert("Gagal memproses pendaftaran DANA: " + (err?.message || "Kesalahan jaringan"));
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  const handlePaymentSuccess = async () => {
    setCheckoutModal((prev) => ({ ...prev, isOpen: false }));
    playVoteNotificationSound();

    if (checkoutModal.orderType === "VOTE" && votingModalCandidate) {
      if (votingData) {
        const nextCats = votingData.categories.map((cat) => ({
          ...cat,
          candidates: cat.candidates.map((cand) =>
            cand.id === votingModalCandidate.id
              ? { ...cand, totalVotes: (cand.totalVotes || 0) + voteAmount }
              : cand
          ),
        }));
        const updatedVoteCfg = { ...votingData, categories: nextCats };
        setVotingData(updatedVoteCfg);
        try {
          await fetch("/api/vote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "VOTE_SUCCESS",
              eventId: eventData?.id,
              candidateId: votingModalCandidate.id,
              votesCount: voteAmount,
              voterName,
              voterWhatsapp,
              orderNumber: checkoutModal.orderNumber,
            }),
          });
        } catch {}
      }
      setVotingModalCandidate(null);
      const candNum = votingModalCandidate?.candidateNumber || votingModalCandidate?.number || "";
      showToast(`✓ Terima kasih! ${voteAmount} suara untuk #${candNum} berhasil terverifikasi.`);
    } else if (checkoutModal.orderType === "TICKET") {
      const code = `CETAS-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const qrData = await generateQRCodeDataUrl(
        createTicketQRString({
          ticketCode: code,
          eventId: eventData?.id || "event",
          tierId: selectedTierId,
          issuedAt: Date.now(),
        })
      );
      setPurchasedTicket({
        ticketCode: code,
        tierName: selectedTierId,
        qrDataUrl: qrData,
        buyerName: buyerName || "Penonton",
      });
      showToast("✓ Pembayaran tiket berhasil! E-Ticket QR Code Anda telah terbit.");
    } else if (checkoutModal.orderType === "REGISTRATION") {
      setRegisteredSuccess({
        regId: checkoutModal.orderNumber,
        teamName: regTeamName,
        school: regSchool,
        amountPaid: checkoutModal.grossAmount,
      });
      showToast("✓ Registrasi berhasil! Data kontingen Anda telah tersimpan.");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#06132E] flex flex-col items-center justify-center text-white px-4">
        <div className="w-16 h-16 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h3 className="text-lg font-black tracking-tight">Memuat Portal Subdomain Event...</h3>
        <p className="text-xs text-slate-400 mt-1">Menghubungkan ke server microsite resmi</p>
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen bg-[#06132E] flex flex-col items-center justify-center text-white px-4 text-center">
        <div className="w-20 h-20 rounded-3xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center text-3xl mb-4">
          ⚠️
        </div>
        <h2 className="text-2xl font-black">Subdomain / Event Tidak Ditemukan</h2>
        <p className="text-xs text-slate-400 max-w-md mt-2 mb-6">
          Event dengan pengenal &quot;{identifier}&quot; belum terdaftar atau telah selesai. Silakan periksa kembali alamat tautan.
        </p>
        <Link
          href="/"
          className="px-6 py-3 rounded-2xl bg-[#00D9FF] text-slate-950 font-black text-xs hover:bg-cyan-400 transition"
        >
          Kembali ke Beranda Utama CETAS
        </Link>
      </div>
    );
  }

  // All candidates across categories with pricePerVote attached from category
  const allCandidates: VoteCandidate[] = votingData
    ? votingData.categories.flatMap((c) =>
        (c.candidates || []).map((cand) => ({
          ...cand,
          categoryId: cand.categoryId || c.id,
          pricePerVote: c.pricePerVote || 2000,
        }))
      )
    : [];

  const effectiveSelectedCategory =
    selectedCategory === "FIRST"
      ? (votingData?.categories?.[0]?.id || "ALL")
      : selectedCategory;

  const currentCategoryObj =
    effectiveSelectedCategory !== "ALL"
      ? votingData?.categories.find((cat) => cat.id === effectiveSelectedCategory)
      : null;

  const filteredCandidates = allCandidates
    .filter((c) => {
      if (effectiveSelectedCategory !== "ALL") {
        if (currentCategoryObj && !currentCategoryObj.candidates?.some((cand) => cand.id === c.id)) {
          return false;
        }
      }
      if (voteSearch) {
        const q = voteSearch.toLowerCase();
        const candSchool = (c.institution || c.school || "").toLowerCase();
        const candNum = (c.candidateNumber || c.number || "").toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          candSchool.includes(q) ||
          candNum.includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => (b.totalVotes || 0) - (a.totalVotes || 0));

  const top3Podium = [...filteredCandidates].slice(0, 3);
  const totalVotesCount = effectiveSelectedCategory === "ALL"
    ? allCandidates.reduce((s, c) => s + (c.totalVotes || 0), 0)
    : (currentCategoryObj?.candidates || []).reduce((s, c) => s + (c.totalVotes || 0), 0);

  // Helper matching kategori fleksibel (e.g. "Tingkat SD/MI" vs "SD/MI")
  const matchCat = (entryCat: string, targetCat: string) => {
    if (!targetCat || targetCat === "ALL") return true;
    const a = (entryCat || "").toLowerCase().replace(/tingkat\s*/g, "").trim();
    const b = (targetCat || "").toLowerCase().replace(/tingkat\s*/g, "").trim();
    return a === b || a.includes(b) || b.includes(a);
  };

  const effectiveLeaderboardCategory =
    leaderboardCategoryFilter === "FIRST"
      ? (getEffectiveRegistrationCategories(eventData)[0]?.name || "ALL")
      : leaderboardCategoryFilter;

  // Manual Leaderboard Data
  const manualLeaderboard: ManualLeaderboardEntry[] = eventData.manualLeaderboard || [];
  const filteredLeaderboard = manualLeaderboard
    .filter((r) => r.isPublished !== false)
    .filter((r) => matchCat(r.category || r.level || "", effectiveLeaderboardCategory))
    .sort((a, b) => a.rank - b.rank);

  const worldTheme = getEventWorldTheme(eventData.worldTheme);

  return (
    <div
      className={`min-h-screen bg-gradient-to-b ${worldTheme.bgGradient} text-white flex flex-col selection:bg-amber-400 selection:text-slate-950 pb-20 md:pb-8 relative overflow-hidden`}
      style={{ fontFamily: eventData.fontFamily || "serif, Georgia, sans-serif" }}
    >
      {/* 0. INTERACTIVE OPENING ENTRANCE / PRELOADER (CETAS PREMIER UNIVERSE) */}
      {!hasEnteredWorld && (
        <EventWorldEntrance
          theme={worldTheme}
          eventTitle={eventData.title}
          mascotUrl={eventData.mascotUrl}
          onEnter={() => {
            setHasEnteredWorld(true);
            try {
              sessionStorage.setItem(`cetas_world_entered_${identifier}`, "true");
              window.dispatchEvent(new Event("cetas:play-bgm"));
            } catch {}
          }}
        />
      )}
      {/* Toast Notification */}
      {copiedNotice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-emerald-500 text-slate-950 text-xs font-black shadow-2xl animate-bounce flex items-center gap-2">
          <span>✓</span>
          <span>{copiedNotice}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBDOMAIN EVENT TOP BAR: Distinct Brand Header (CETAS Official) */}
      {/* ========================================================================= */}
      <header className="sticky top-0 z-40 bg-[#160205]/95 backdrop-blur-md border-b border-amber-500/20 shadow-lg">
        {/* Top Ticker: Subdomain Pill, Return to Hub & Share */}
        <div className="border-b border-white/5 py-1.5 px-4 sm:px-8 text-[11px] flex items-center justify-between gap-3 text-slate-400">
          <div className="flex items-center gap-2">
            <span className="text-amber-300 font-bold text-[10px] uppercase tracking-wider font-serif flex items-center gap-1.5">
              <span>{worldTheme.openingIcon || "👑"}</span>
              <span>PORTAL RESMI TURNAMEN</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold hover:bg-emerald-500/25 transition text-[10px]"
            >
              <Share2 className="h-3 w-3" />
              Bagikan
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("cetas:open-login"))}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-[#00D9FF] hover:bg-cyan-500/25 font-bold transition text-[10px] shadow-sm"
            >
              <LogIn className="h-3 w-3" />
              Masuk / Akun
            </button>
            <Link
              href="/"
              className="text-[10px] text-slate-400 hover:text-white transition flex items-center gap-1"
            >
              ← Portal CETAS
            </Link>
          </div>
        </div>

        {/* Main Event Header: Title, Logo, BGM & Nav */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 p-0.5 shrink-0 shadow-md">
                <img
                  src={eventData.logoUrl || "/logo/lkbb-baravos-logo.png"}
                  alt={eventData.title}
                  className="w-full h-full object-contain p-1 rounded-2xl bg-slate-950"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-orange-500/20 text-orange-400 border border-orange-500/30">
                    {eventData.category || "TURNAMEN RESMI"}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">
                    {eventData.organizer || "Cetas Event Organizer"}
                  </span>
                </div>
                <h1 className="text-base sm:text-lg font-black text-white truncate tracking-tight">
                  {eventData.title}
                </h1>
              </div>
            </div>
          </div>

          {/* Desktop Nav Sub-Tabs */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: "home", label: "Beranda", icon: Home },
              { id: "vote", label: "E-Voting", icon: Vote, badge: eventData?.status === "FINISHED" ? undefined : "LIVE" },
              { id: "tickets", label: "Beli Tiket", icon: Ticket },
              { id: "register", label: "Daftar Tim", icon: UserPlus },
              { id: "leaderboard", label: "Klasemen Juara", icon: Trophy },
              { id: "coach", label: "Portal Pelatih", icon: GraduationCap },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id || (tab.id === "coach" && activeTab === "info");
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 shrink-0 ${
                    isActive
                      ? "bg-[#00D9FF] text-slate-950 shadow-md shadow-cyan-500/25"
                      : "bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className="text-[8px] font-black px-1.5 py-0.2 rounded-full bg-rose-500 text-white animate-pulse">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("cetas:open-login"))}
              className="px-3 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 shrink-0 bg-cyan-500/10 hover:bg-cyan-500/20 text-[#00D9FF] border border-[#00D9FF]/40 ml-1.5 shadow-[0_0_12px_rgba(0,217,255,0.15)]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk</span>
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA */}
      {/* ========================================================================= */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 pb-24 md:pb-8 space-y-8">
        {/* Countdown Banner Strip */}
        <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-blue-950/70 via-slate-900/90 to-purple-950/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <span className="text-2xl">⏳</span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-cyan-400">
                Hitung Mundur Waktu Pelaksanaan
              </div>
              <div className="text-xs text-slate-300">
                {eventData.date ? formatDate(eventData.date) : "Segera Dimulai"} • {eventData.location}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-center font-mono">
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
              <div className="text-base font-black text-amber-400">{countdown.days}</div>
              <div className="text-[9px] text-slate-400 uppercase font-sans">Hari</div>
            </div>
            <span className="text-slate-500 font-bold">:</span>
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
              <div className="text-base font-black text-white">{countdown.hours}</div>
              <div className="text-[9px] text-slate-400 uppercase font-sans">Jam</div>
            </div>
            <span className="text-slate-500 font-bold">:</span>
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
              <div className="text-base font-black text-white">{countdown.minutes}</div>
              <div className="text-[9px] text-slate-400 uppercase font-sans">Menit</div>
            </div>
            <span className="text-slate-500 font-bold">:</span>
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
              <div className="text-base font-black text-cyan-400">{countdown.seconds}</div>
              <div className="text-[9px] text-slate-400 uppercase font-sans">Detik</div>
            </div>
          </div>
        </div>

        {/* --------------------------------------------------------------------- */}
        {/* TAB 1: BERANDA EVENT (OVERVIEW / MICROSITE HUB) */}
        {/* --------------------------------------------------------------------- */}
        {activeTab === "home" && (
          <div className="space-y-8">
            {/* ================================================================= */}
            {/* THEMATIC WORLD HERO SECTION (KERAJAAN DEMAK BINTORO - CETAS OFFICIAL) */}
            {/* ================================================================= */}
            <div
              className={`rounded-3xl border overflow-hidden relative shadow-2xl backdrop-blur-xl p-6 sm:p-10 lg:p-12 ${
                worldTheme.id === "ROYAL_EMPIRE"
                  ? "bg-[#180408]/95 border-amber-500/40 shadow-[0_10px_50px_rgba(253,203,110,0.15)]"
                  : worldTheme.id === "CYBER_ARENA"
                  ? "bg-[#060D24]/95 border-cyan-500/40 shadow-[0_10px_50px_rgba(0,217,255,0.15)]"
                  : "bg-[#051824]/95 border-amber-500/30 shadow-[0_10px_50px_rgba(226,183,85,0.15)]"
              }`}
            >
              {/* Background Ambient Glow & Star Dust */}
              <div
                className={`absolute -top-32 -left-32 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
                  worldTheme.id === "ROYAL_EMPIRE"
                    ? "bg-amber-500/20"
                    : worldTheme.id === "CYBER_ARENA"
                    ? "bg-cyan-500/20"
                    : "bg-amber-500/15"
                }`}
              />
              <div
                className={`absolute -bottom-32 -right-32 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
                  worldTheme.id === "ROYAL_EMPIRE"
                    ? "bg-rose-600/20"
                    : worldTheme.id === "CYBER_ARENA"
                    ? "bg-blue-600/20"
                    : "bg-cyan-500/10"
                }`}
              />

              {/* Grid 2-Kolom Hero: Teks & Aksi (Kiri) + Centerpiece 3D Berputar (Kanan) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
                {/* Kolom Kiri: Teks & Aksi */}
                <div className="lg:col-span-7 space-y-4 text-left">
                  {/* Parchment / Royal Badge Pill */}
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300 text-xs font-serif font-black tracking-wider shadow-lg">
                    <span>{worldTheme.openingIcon}</span>
                    <span>{eventData.title.toUpperCase()}</span>
                  </div>

                  {/* 3D Gold Embossed Metallic Title */}
                  <h1
                    className="text-4xl sm:text-6xl lg:text-7xl font-serif font-black uppercase tracking-tight leading-none"
                    style={{
                      background: "linear-gradient(180deg, #FFF9D2 0%, #F5D372 30%, #D49C2B 65%, #7A4B0A 100%)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.85)) drop-shadow(0 0 25px rgba(226, 183, 85, 0.35))",
                    }}
                  >
                    {eventData.title}
                  </h1>

                  {/* Anchor / Crown Ornament & Subtitle */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-3">
                      <span className="h-[1px] w-8 sm:w-16 bg-gradient-to-r from-transparent to-amber-400/60" />
                      <span className="text-amber-400 text-base sm:text-lg">
                        {worldTheme.openingIcon || "👑"}
                      </span>
                      <span className="h-[1px] w-8 sm:w-16 bg-gradient-to-l from-transparent to-amber-400/60" />
                    </div>
                    <h2 className="text-sm sm:text-base font-serif font-bold text-amber-200/90 uppercase tracking-widest">
                      {eventData.subtitle || worldTheme.openingSubtitle || "KOMPETISI BERGENGSI & PRESTASI AKBAR"}
                    </h2>
                  </div>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-slate-300/90 max-w-xl leading-relaxed">
                    {eventData.description ||
                      "Pusat informasi resmi kejuaraan, registrasi kontingen terverifikasi, agenda kegiatan, dan sistem rekapitulasi penilaian digital transparan secara real-time."}
                  </p>

                  {/* Date & Location Badges */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <div className="px-3.5 py-1.5 rounded-xl bg-black/50 border border-amber-500/30 text-amber-200 text-xs font-serif flex items-center gap-2 shadow-inner">
                      <Calendar className="h-3.5 w-3.5 text-amber-400" />
                      <span>{formatDate(eventData.date)}</span>
                    </div>
                    <div className="px-3.5 py-1.5 rounded-xl bg-black/50 border border-amber-500/30 text-amber-200 text-xs font-serif flex items-center gap-2 shadow-inner">
                      <MapPin className="h-3.5 w-3.5 text-amber-400" />
                      <span className="truncate max-w-[200px]">{eventData.location || "AKAN DIINFOKAN"}</span>
                    </div>
                  </div>

                  {/* Action Buttons (CETAS Universe Pill Buttons) */}
                  <div className="flex flex-wrap items-center gap-3 pt-3">
                    <button
                      onClick={() => setActiveTab("vote")}
                      className="px-6 py-3 rounded-full bg-gradient-to-r from-[#D49C2B] via-[#F5D372] to-[#D49C2B] text-slate-950 font-serif font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition flex items-center gap-2"
                    >
                      <span>{worldTheme.openingIcon}</span>
                      <span>PANTAU QUICK COUNT</span>
                    </button>
                    <button
                      onClick={() => setActiveTab("tickets")}
                      className="px-5 py-3 rounded-full bg-black/50 hover:bg-black/70 border border-amber-400/50 text-amber-200 font-serif font-bold text-xs uppercase tracking-wider shadow-md hover:border-amber-300 transition active:scale-95 flex items-center gap-2"
                    >
                      <span>🎟️</span>
                      <span>E-TIKET MASUK</span>
                    </button>
                    <button
                      onClick={() => setActiveTab("register")}
                      className="px-4 py-3 rounded-full bg-black/40 hover:bg-black/60 border border-white/20 text-slate-200 font-serif font-medium text-xs uppercase tracking-wider transition active:scale-95 flex items-center gap-2"
                    >
                      <span>📝</span>
                      <span>DAFTAR TIM</span>
                    </button>
                    <button
                      onClick={() => setActiveTab("leaderboard")}
                      className="px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-serif font-medium text-xs uppercase tracking-wider transition active:scale-95 flex items-center gap-2"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      <span>KLASEMEN JUARA</span>
                    </button>
                  </div>
                </div>

                {/* Kolom Kanan: 3D Centerpiece Maskot Gagah Tanpa Lingkaran */}
                <div className="lg:col-span-5 relative flex items-center justify-center py-8 lg:py-6 px-4">
                  <div className="relative">
                    {/* The Centerpiece Component: Maskot Mandiri Berdiri Gagah */}
                    <EventWorldCenterpiece
                      theme={worldTheme}
                      logoUrl={eventData.mascotUrl}
                      size={290}
                    />

                    {/* Floating Badge 1: Top Right (Diposisikan di atas sayap tanpa tumpang tindih) */}
                    <div className="absolute -top-7 sm:-top-9 -right-3 sm:-right-8 lg:-right-12 px-3.5 py-2 rounded-2xl bg-[#1A0307]/95 border border-amber-500/50 shadow-2xl backdrop-blur-md flex items-center gap-2.5 z-20 hover:scale-105 transition-transform">
                      <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 text-xs shrink-0">
                        {worldTheme.openingIcon || "👑"}
                      </div>
                      <div className="text-left">
                        <div className="text-[11px] font-black text-amber-200 uppercase font-serif tracking-wide whitespace-nowrap">
                          PORTAL RESMI
                        </div>
                        <div className="text-[9px] text-amber-400/90 font-mono whitespace-nowrap">
                          {eventData.status === "FINISHED" ? "KEJUARAAN RESMI • SELESAI" : "KEJUARAAN RESMI • AKTIF"}
                        </div>
                      </div>
                    </div>

                    {/* Floating Badge 2: Bottom Left (Diposisikan di bawah cakar/alas tanpa tumpang tindih) */}
                    <div className="absolute -bottom-7 sm:-bottom-9 -left-3 sm:-left-8 lg:-left-12 px-3.5 py-2 rounded-2xl bg-[#1A0307]/95 border border-amber-500/50 shadow-2xl backdrop-blur-md flex items-center gap-2.5 z-20 hover:scale-105 transition-transform">
                      <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 text-xs shrink-0">
                        ⚔️
                      </div>
                      <div className="text-left">
                        <div className="text-[11px] font-black text-amber-200 uppercase font-serif tracking-wide whitespace-nowrap">
                          {allCandidates.length > 0 ? `${allCandidates.length} KONTINGEN` : "41 KONTINGEN"}
                        </div>
                        <div className="text-[9px] text-amber-400/90 font-mono whitespace-nowrap">
                          Tingkat Nasional
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Silhouette Decoration: Gapura Keraton & Masjid Agung Demak (Atap Tumpang Tiga Klasik) */}
              <div className="absolute bottom-0 left-0 w-80 h-16 pointer-events-none opacity-25 hidden sm:block">
                <svg viewBox="0 0 340 70" className="w-full h-full text-amber-500 fill-current">
                  <path d="M 0,70 L 0,45 L 20,45 L 20,35 L 30,35 L 30,45 L 50,45 L 60,30 L 70,30 L 70,20 L 78,12 L 80,5 L 82,12 L 90,20 L 90,30 L 100,30 L 110,45 L 130,45 L 130,35 L 140,35 L 140,45 L 160,45 L 175,25 L 185,25 L 190,15 L 195,5 L 200,15 L 205,25 L 215,25 L 230,45 L 250,45 L 250,35 L 260,35 L 260,45 L 280,45 L 290,30 L 300,20 L 305,10 L 310,20 L 320,30 L 330,45 L 340,45 L 340,70 Z" />
                </svg>
              </div>
            </div>

            {/* 4 Quick Access Cards (CETAS Hub) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div
                onClick={() => setActiveTab("vote")}
                className="cursor-pointer p-5 rounded-3xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 transition group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="p-2.5 rounded-2xl bg-amber-500 text-slate-950 text-xl font-bold">
                      🗳️
                    </span>
                    <span className="text-[10px] font-black uppercase text-amber-400 px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/20">
                      {eventData.status === "FINISHED" ? "HASIL VOTE" : "LIVE VOTE"}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">E-Voting Pleton Favorit</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Dukung pleton dan komandan favoritmu. Hasil suara langsung terakumulasi pada podium klasemen live.
                  </p>
                </div>
                <div className="pt-4 border-t border-amber-500/20 mt-4 text-xs font-black text-amber-400 flex items-center justify-between group-hover:translate-x-1 transition">
                  <span>Mulai Beri Suara</span>
                  <span>→</span>
                </div>
              </div>

              <div
                onClick={() => setActiveTab("tickets")}
                className="cursor-pointer p-5 rounded-3xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/15 transition group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="p-2.5 rounded-2xl bg-cyan-500 text-slate-950 text-xl font-bold">
                      🎟️
                    </span>
                    <span className="text-[10px] font-black uppercase text-cyan-400 px-2 py-0.5 rounded-full bg-cyan-400/10 border border-cyan-400/20">
                      TIKET READY
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">Beli Tiket Masuk Gate</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Pesan tiket penonton arena & tribun. E-Ticket QR Code resmi langsung terbit dan siap discan di pintu masuk.
                  </p>
                </div>
                <div className="pt-4 border-t border-cyan-500/20 mt-4 text-xs font-black text-cyan-400 flex items-center justify-between group-hover:translate-x-1 transition">
                  <span>Pesan E-Ticket</span>
                  <span>→</span>
                </div>
              </div>

              <div
                onClick={() => setActiveTab("register")}
                className="cursor-pointer p-5 rounded-3xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/15 transition group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="p-2.5 rounded-2xl bg-purple-600 text-white text-xl font-bold">
                      📝
                    </span>
                    <span className="text-[10px] font-black uppercase text-purple-300 px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20">
                      PENDAFTARAN
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">Pendaftaran Kontingen</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    {isFreeRegistration
                      ? "Daftarkan pasukan sekolah SD, SMP, SMA atau Purna secara 100% Bebas Biaya (Gratis)."
                      : "Daftarkan pasukan sekolah SD, SMP, SMA atau Purna. Pilihan skema pembayaran lunas atau DP 50%."}
                  </p>
                </div>
                <div className="pt-4 border-t border-purple-500/20 mt-4 text-xs font-black text-purple-300 flex items-center justify-between group-hover:translate-x-1 transition">
                  <span>Isi Formulir Tim</span>
                  <span>→</span>
                </div>
              </div>

              <div
                onClick={() => setActiveTab("leaderboard")}
                className="cursor-pointer p-5 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 transition group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="p-2.5 rounded-2xl bg-emerald-500 text-slate-950 text-xl font-bold">
                      🏆
                    </span>
                    <span className="text-[10px] font-black uppercase text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-400/10 border border-emerald-400/20">
                      LEADERBOARD
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">Klasemen Juara Resmi</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Rekapitulasi peringkat nilai akhir, juara utama, juara umum, danton terbaik, dan perolehan trofi resmi.
                  </p>
                </div>
                <div className="pt-4 border-t border-emerald-500/20 mt-4 text-xs font-black text-emerald-400 flex items-center justify-between group-hover:translate-x-1 transition">
                  <span>Lihat Klasemen</span>
                  <span>→</span>
                </div>
              </div>
            </div>

            {/* Event Detail & Location Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-3xl border border-white/10 bg-white/5 space-y-2">
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-cyan-400" />
                  <span>Waktu & Tanggal Pelaksanaan</span>
                </div>
                <div className="text-sm font-black text-white">
                  {eventData.date ? formatDate(eventData.date) : "TBA"}
                </div>
                <div className="text-xs text-slate-400">{eventData.time || "08:00 - 17:00 WIB"}</div>
              </div>

              <div className="p-5 rounded-3xl border border-white/10 bg-white/5 space-y-2">
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-rose-400" />
                  <span>Lokasi & Venue Arena</span>
                </div>
                <div className="text-sm font-black text-white truncate">{eventData.location}</div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventData.location)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-cyan-400 font-bold hover:underline inline-flex items-center gap-1"
                >
                  <span>Buka di Google Maps</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="p-5 rounded-3xl border border-white/10 bg-white/5 space-y-2">
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-amber-400" />
                  <span>Portal Pelatih &amp; Juknis</span>
                </div>
                <div className="text-sm font-black text-white">Berkas Resmi &amp; Undangan</div>
                <button
                  onClick={() => setActiveTab("coach")}
                  className="text-xs text-amber-400 font-bold hover:underline inline-flex items-center gap-1"
                >
                  <span>Buka Portal Pelatih →</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* TAB 2: E-VOTING (CETAS VOTE) */}
        {/* --------------------------------------------------------------------- */}
        {activeTab === "vote" && (
          <div className="space-y-8">
            {/* Live Voting Header & Podium Top 3 */}
            <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-b from-[#16274D] to-[#0A1633] p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                    LIVE LEADERBOARD E-VOTING
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Klasemen Suara Terfavorit ({eventData.title})
                  </h2>
                  <p className="text-xs text-slate-300">
                    Peringkat real-time dihitung otomatis saat suara voting lunas diverifikasi.
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">
                    {effectiveSelectedCategory === "ALL" ? "Total Suara Terkumpul" : `Total Suara ${currentCategoryObj?.title || ""}`}
                  </span>
                  <span className="text-3xl font-black text-amber-400 font-mono">
                    {totalVotesCount.toLocaleString("id-ID")} <span className="text-xs text-slate-300 font-sans">Suara</span>
                  </span>
                </div>
              </div>

              {/* Category Filter Pills on Podium (Per Tingkat) */}
              {votingData && votingData.categories.length > 1 && (
                <div className="pt-1">
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                    <span className="text-xs font-bold text-slate-400 shrink-0 flex items-center gap-1">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" /> Pilih Tingkat:
                    </span>
                    {votingData.categories.map((cat) => {
                      const isSelected = effectiveSelectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition shrink-0 flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20 scale-105"
                              : "bg-white/10 text-slate-300 hover:bg-white/20 border border-white/10"
                          }`}
                        >
                          <span>🏆 {cat.title}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                              isSelected ? "bg-slate-900 text-amber-300" : "bg-white/10 text-slate-300"
                            }`}
                          >
                            {cat.candidates?.length || 0} Tim
                          </span>
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setSelectedCategory("ALL")}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition shrink-0 flex items-center gap-1.5 ${
                        effectiveSelectedCategory === "ALL"
                          ? "bg-[#00D9FF] text-slate-950 shadow-md shadow-cyan-400/20 scale-105"
                          : "bg-white/10 text-slate-300 hover:bg-white/20 border border-white/10"
                      }`}
                    >
                      <span>🌐 Semua Tingkat</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          effectiveSelectedCategory === "ALL"
                            ? "bg-slate-900 text-[#00D9FF]"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {allCandidates.length}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Championship Podium (Mimbar Kejuaraan 2 - 1 - 3, Tetap 3 Kolom di Smartphone) */}
              {top3Podium.length > 0 && (
                <div className="pt-3">
                  <div className="grid grid-cols-3 items-end gap-2 sm:gap-4 max-w-4xl mx-auto">
                    {/* PODIUM #2: JUARA 2 (Perak - Sisi Kiri) */}
                    <div className="flex flex-col items-center">
                      {top3Podium[1] ? (
                        <div className="w-full p-2 sm:p-4 rounded-2xl bg-gradient-to-b from-slate-400/20 via-slate-800/40 to-slate-900/60 border border-slate-400/60 shadow-lg flex flex-col justify-between mb-2">
                          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                            <span className="text-[9px] sm:text-xs font-black px-1.5 sm:px-2.5 py-0.5 rounded-full bg-slate-300 text-slate-950 flex items-center gap-1 shadow-xs">
                              <span>🥈</span>
                              <span className="hidden sm:inline">JUARA 2</span>
                              <span className="sm:hidden">#2</span>
                            </span>
                            <span className="font-mono text-[9px] sm:text-xs font-black text-slate-300">
                              #{top3Podium[1].candidateNumber || top3Podium[1].number}
                            </span>
                          </div>

                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-2.5 text-center sm:text-left">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-slate-800 overflow-hidden shrink-0 border border-slate-400/40 shadow-xs">
                              <img
                                src={top3Podium[1].photoUrl || top3Podium[1].photo || "/mascot/ceti_transparent.png"}
                                alt={top3Podium[1].name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-black text-[11px] sm:text-sm text-white truncate leading-tight">
                                {top3Podium[1].name}
                              </h4>
                              <p className="text-[9px] sm:text-xs text-slate-300 truncate">
                                {top3Podium[1].institution || top3Podium[1].school}
                              </p>
                            </div>
                          </div>

                          <div className="mt-2 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1">
                            <div>
                              <span className="text-[8px] sm:text-[10px] text-slate-400 block">Suara</span>
                              <span className="text-xs sm:text-base font-black text-slate-200 font-mono">
                                {(top3Podium[1].totalVotes || 0).toLocaleString("id-ID")}
                              </span>
                            </div>
                            <button
                              onClick={() => handleOpenVoteModal(top3Podium[1])}
                              className="w-full sm:w-auto px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-200 hover:bg-white text-slate-950 text-[10px] sm:text-xs font-black transition active:scale-95 shadow-sm"
                            >
                              + Vote
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full h-24 rounded-2xl border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500 mb-2">
                          Posisi #2
                        </div>
                      )}

                      {/* Balok Mimbar Juara 2 (Perak) */}
                      <div className="w-full h-16 sm:h-24 rounded-t-2xl bg-gradient-to-t from-slate-800 via-slate-600 to-slate-400 border-t-2 border-x-2 border-slate-300 shadow-xl flex flex-col items-center justify-center text-slate-950">
                        <span className="text-2xl sm:text-4xl font-black font-serif drop-shadow-md">2</span>
                        <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-slate-900">PERAK</span>
                      </div>
                    </div>

                    {/* PODIUM #1: JUARA 1 (Emas - Tengah - Paling Tinggi) */}
                    <div className="flex flex-col items-center -translate-y-2 sm:-translate-y-4">
                      {top3Podium[0] && (
                        <div className="w-full p-2.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-amber-500/30 via-amber-950/60 to-black/80 border-2 border-amber-400 shadow-2xl shadow-amber-500/25 flex flex-col justify-between mb-2 relative overflow-hidden">
                          {/* Mahkota Emas Juara 1 */}
                          <div className="absolute top-1 right-2 sm:right-3 text-sm sm:text-xl animate-bounce">
                            👑
                          </div>

                          <div className="flex items-center justify-between mb-1.5 sm:mb-2.5">
                            <span className="text-[9px] sm:text-xs font-black px-2 sm:px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 flex items-center gap-1 shadow-md shadow-amber-500/40">
                              <span>🥇</span>
                              <span className="hidden sm:inline">JUARA 1</span>
                              <span className="sm:hidden">#1</span>
                            </span>
                            <span className="font-mono text-[9px] sm:text-xs font-black text-amber-300 pr-5 sm:pr-6">
                              #{top3Podium[0].candidateNumber || top3Podium[0].number}
                            </span>
                          </div>

                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 text-center sm:text-left">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-amber-950/60 overflow-hidden shrink-0 border-2 border-amber-400 shadow-md">
                              <img
                                src={top3Podium[0].photoUrl || top3Podium[0].photo || "/mascot/ceti_transparent.png"}
                                alt={top3Podium[0].name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-black text-xs sm:text-base text-amber-200 truncate leading-tight">
                                {top3Podium[0].name}
                              </h4>
                              <p className="text-[9px] sm:text-xs text-slate-200 truncate">
                                {top3Podium[0].institution || top3Podium[0].school}
                              </p>
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2.5 border-t border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-1.5">
                            <div>
                              <span className="text-[8px] sm:text-[10px] text-amber-300/80 uppercase font-bold block">Total Suara</span>
                              <span className="text-sm sm:text-lg font-black text-amber-400 font-mono">
                                {(top3Podium[0].totalVotes || 0).toLocaleString("id-ID")}
                              </span>
                            </div>
                            <button
                              onClick={() => handleOpenVoteModal(top3Podium[0])}
                              className="w-full sm:w-auto px-2.5 py-1 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-[10px] sm:text-xs font-black transition active:scale-95 shadow-md shadow-amber-500/40"
                            >
                              + Vote
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Balok Mimbar Juara 1 (Emas - Paling Tinggi) */}
                      <div className="w-full h-24 sm:h-36 rounded-t-2xl bg-gradient-to-t from-amber-700 via-amber-500 to-yellow-300 border-t-2 border-x-2 border-amber-200 shadow-2xl flex flex-col items-center justify-center text-slate-950">
                        <span className="text-3xl sm:text-5xl font-black font-serif drop-shadow-md">1</span>
                        <span className="text-[9px] sm:text-xs font-black uppercase tracking-widest text-slate-950">EMAS</span>
                      </div>
                    </div>

                    {/* PODIUM #3: JUARA 3 (Perunggu - Sisi Kanan) */}
                    <div className="flex flex-col items-center">
                      {top3Podium[2] ? (
                        <div className="w-full p-2 sm:p-4 rounded-2xl bg-gradient-to-b from-amber-800/20 via-slate-800/40 to-slate-900/60 border border-amber-700/60 shadow-lg flex flex-col justify-between mb-2">
                          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                            <span className="text-[9px] sm:text-xs font-black px-1.5 sm:px-2.5 py-0.5 rounded-full bg-amber-700 text-white flex items-center gap-1 shadow-xs">
                              <span>🥉</span>
                              <span className="hidden sm:inline">JUARA 3</span>
                              <span className="sm:hidden">#3</span>
                            </span>
                            <span className="font-mono text-[9px] sm:text-xs font-black text-amber-400">
                              #{top3Podium[2].candidateNumber || top3Podium[2].number}
                            </span>
                          </div>

                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-2.5 text-center sm:text-left">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-slate-800 overflow-hidden shrink-0 border border-amber-700/40 shadow-xs">
                              <img
                                src={top3Podium[2].photoUrl || top3Podium[2].photo || "/mascot/ceti_transparent.png"}
                                alt={top3Podium[2].name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-black text-[11px] sm:text-sm text-white truncate leading-tight">
                                {top3Podium[2].name}
                              </h4>
                              <p className="text-[9px] sm:text-xs text-slate-300 truncate">
                                {top3Podium[2].institution || top3Podium[2].school}
                              </p>
                            </div>
                          </div>

                          <div className="mt-2 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1">
                            <div>
                              <span className="text-[8px] sm:text-[10px] text-slate-400 block">Suara</span>
                              <span className="text-xs sm:text-base font-black text-amber-500 font-mono">
                                {(top3Podium[2].totalVotes || 0).toLocaleString("id-ID")}
                              </span>
                            </div>
                            <button
                              onClick={() => handleOpenVoteModal(top3Podium[2])}
                              className="w-full sm:w-auto px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[10px] sm:text-xs font-black transition active:scale-95 shadow-sm"
                            >
                              + Vote
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full h-20 rounded-2xl border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500 mb-2">
                          Posisi #3
                        </div>
                      )}

                      {/* Balok Mimbar Juara 3 (Perunggu) */}
                      <div className="w-full h-12 sm:h-18 rounded-t-2xl bg-gradient-to-t from-amber-950 via-amber-800 to-amber-600 border-t-2 border-x-2 border-amber-500 shadow-lg flex flex-col items-center justify-center text-amber-100">
                        <span className="text-xl sm:text-3xl font-black font-serif drop-shadow-md">3</span>
                        <span className="text-[7px] sm:text-[9px] font-black uppercase tracking-widest text-amber-200">PERUNGGU</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Category Filter & Search Bar */}
            <div className="p-4 sm:p-5 rounded-3xl border border-white/10 bg-white/5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-400">Pilih Kategori:</span>
                  <button
                    onClick={() => setSelectedCategory("ALL")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      effectiveSelectedCategory === "ALL"
                        ? "bg-[#00D9FF] text-slate-950 font-black"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    Semua ({allCandidates.length})
                  </button>
                  {votingData?.categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        effectiveSelectedCategory === cat.id
                          ? "bg-[#00D9FF] text-slate-950 font-black shadow-md"
                          : "bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      <span>{cat.title} ({cat.candidates?.length || 0})</span>
                      <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                        effectiveSelectedCategory === cat.id
                          ? "bg-slate-950 text-cyan-300 font-bold"
                          : "bg-white/10 text-amber-300"
                      }`}>
                        {formatRupiah(cat.pricePerVote)}/vote
                      </span>
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[220px]">
                  <input
                    type="text"
                    value={voteSearch}
                    onChange={(e) => setVoteSearch(e.target.value)}
                    placeholder="Cari pleton / sekolah..."
                    className="w-full text-xs rounded-xl border border-white/10 bg-black/40 pl-8 pr-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                  <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                </div>
              </div>
            </div>

            {/* Candidate Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="p-5 rounded-3xl border border-white/10 bg-white/5 hover:border-amber-400/40 transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-slate-900 border border-white/10 text-amber-400">
                        #{cand.candidateNumber || cand.number}
                      </span>
                      <span className="text-xs font-mono font-bold text-cyan-400">
                        {(cand.totalVotes || 0).toLocaleString("id-ID")} Suara
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-800 overflow-hidden shrink-0 border border-white/10">
                        <img
                          src={cand.photoUrl || cand.photo || "/mascot/ceti_transparent.png"}
                          alt={cand.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-sm text-white truncate">{cand.name}</h4>
                        <p className="text-xs text-slate-400 truncate">{cand.institution || cand.school}</p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleOpenVoteModal(cand)}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition active:scale-95 flex items-center justify-center gap-1.5"
                  >
                    <Vote className="h-4 w-4" />
                    <span>Beri Suara ({formatRupiah(getCandidatePrice(cand))}/vote)</span>
                  </button>
                </div>
              ))}
            </div>

            {filteredCandidates.length === 0 && (
              <div className="py-16 text-center text-slate-400 text-xs">
                Tidak ada kandidat voting yang sesuai dengan pencarian.
              </div>
            )}
          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* TAB 3: BELI TIKET MASUK (CETAS TICKET) */}
        {/* --------------------------------------------------------------------- */}
        {activeTab === "tickets" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-400/10 border border-cyan-400/30 text-cyan-300 text-xs font-black">
                <Ticket className="h-3.5 w-3.5" />
                TIKET MASUK RESMI • DANA WIDGET
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Beli Tiket Masuk {eventData.title}
              </h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Pilih kategori tiket penonton, selesaikan pembayaran aman via DANA Widget &amp; E-Wallet, dan dapatkan E-Ticket QR Code resmi instan.
              </p>
            </div>

            {purchasedTicket ? (
              /* Success E-Ticket Card */
              <div className="p-6 sm:p-8 rounded-3xl border-2 border-emerald-400 bg-gradient-to-b from-emerald-950/40 via-slate-900 to-slate-900 space-y-6 shadow-2xl">
                <div className="text-center space-y-2">
                  <div className="w-14 h-14 rounded-full bg-emerald-400/20 text-emerald-400 flex items-center justify-center mx-auto text-2xl">
                    ✓
                  </div>
                  <h3 className="text-xl font-black text-white">E-Ticket Berhasil Diterbitkan!</h3>
                  <p className="text-xs text-slate-300">
                    Tunjukkan QR Code berikut kepada petugas scanner di pintu masuk arena.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white text-slate-950 flex flex-col items-center text-center space-y-3">
                  <span className="font-mono text-xs font-black uppercase text-slate-500">
                    KODE TIKET: {purchasedTicket.ticketCode}
                  </span>
                  <div className="p-2 border-2 border-slate-900 rounded-xl">
                    <img
                      src={purchasedTicket.qrDataUrl}
                      alt="Ticket QR"
                      className="w-48 h-48 object-contain"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-base font-black">{purchasedTicket.buyerName}</div>
                    <div className="text-xs text-slate-600 font-bold">{purchasedTicket.tierName}</div>
                    <div className="text-[11px] text-slate-500">{eventData.title} • {eventData.location}</div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => window.print()}
                    className="flex-1 py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs hover:bg-emerald-400 transition"
                  >
                    Cetak / Simpan E-Ticket
                  </button>
                  <button
                    onClick={() => setPurchasedTicket(null)}
                    className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold transition"
                  >
                    Beli Tiket Lain
                  </button>
                </div>
              </div>
            ) : (
              /* Ticket Order Form */
              <div className="p-6 sm:p-8 rounded-3xl border border-white/10 bg-white/5 space-y-6 shadow-xl">
                {/* Login / Check Ticket Banner */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/80 via-[#0B1C3D] to-cyan-950/60 border border-[#00D9FF]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_0_20px_rgba(0,217,255,0.12)]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#00D9FF]/15 border border-[#00D9FF]/30 text-[#00D9FF] flex items-center justify-center shrink-0">
                      <LogIn className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-white flex items-center gap-2">
                        <span>Akses Masuk & Cek E-Tiket</span>
                        <span className="px-1.5 py-0.5 text-[9px] font-black rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          RESMI
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Masuk untuk auto-fill data pemesan atau lacak kode tiket Anda.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent("cetas:open-login"))}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00D9FF] to-[#0099FF] hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs transition shadow-md shrink-0 flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Masuk / Cek E-Tiket</span>
                  </button>
                </div>

                {/* Tier Selector */}
                <div className="space-y-3">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                    1. Pilih Kategori / Tier Tiket:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(eventData.tiers && eventData.tiers.length > 0 ? eventData.tiers : [
                      { id: "tier-reg", name: "Tiket Reguler", price: eventData.price || 25000, quotaRemaining: 300, quotaTotal: 300 }
                    ]).map((tier) => {
                      const isSelected = selectedTierId === tier.id;
                      return (
                        <div
                          key={tier.id}
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`cursor-pointer p-4 rounded-2xl border-2 transition flex items-center justify-between ${
                            isSelected
                              ? "border-cyan-400 bg-cyan-500/10 shadow-md"
                              : "border-white/10 bg-white/5 hover:border-white/20"
                          }`}
                        >
                          <div>
                            <div className="font-black text-sm text-white">{tier.name}</div>
                            <div className="text-xs font-bold text-amber-400 mt-0.5">
                              {formatRupiah(tier.price)}
                            </div>
                            <span className="text-[10px] text-slate-400">
                              Sisa Kuota: {tier.quotaRemaining ?? tier.quotaTotal} tiket
                            </span>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${isSelected ? "border-cyan-400 bg-cyan-400" : "border-slate-500"}`}>
                            {isSelected && <span className="text-[10px] text-slate-950 font-black">✓</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Qty Selector */}
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-300 uppercase tracking-wider">
                      2. Jumlah Tiket:
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTicketQty((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black flex items-center justify-center text-sm"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={eventData.tiers?.find((t) => t.id === selectedTierId)?.quotaRemaining || 500}
                        value={ticketQty}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          const maxQ = eventData.tiers?.find((t) => t.id === selectedTierId)?.quotaRemaining || 500;
                          if (isNaN(val)) setTicketQty(1);
                          else setTicketQty(Math.min(maxQ, Math.max(1, val)));
                        }}
                        className="w-16 h-8 text-center font-mono text-base font-black rounded-xl bg-black/40 border border-white/20 text-white focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const maxQ = eventData.tiers?.find((t) => t.id === selectedTierId)?.quotaRemaining || 500;
                          setTicketQty((q) => Math.min(maxQ, q + 1));
                        }}
                        className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black flex items-center justify-center text-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Quick Preset Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-slate-400 mr-1 font-semibold">Pilihan Cepat:</span>
                    {[1, 2, 3, 5, 10, 15, 20, 30, 50].map((num) => {
                      const maxQ = eventData.tiers?.find((t) => t.id === selectedTierId)?.quotaRemaining || 500;
                      if (num > maxQ) return null;
                      return (
                        <button
                          type="button"
                          key={num}
                          onClick={() => setTicketQty(num)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                            ticketQty === num
                              ? "bg-cyan-500/25 border-cyan-400 text-cyan-300 shadow-sm"
                              : "bg-white/5 border-white/10 text-slate-300 hover:border-white/20"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Buyer Details */}
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                    3. Data Pemesan (Untuk Pengiriman E-Ticket):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nomor WhatsApp *</label>
                      <input
                        type="tel"
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[11px] text-slate-400 block mb-1">Alamat Email *</label>
                      <input
                        type="email"
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="budi@gmail.com"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Total and Checkout CTA */}
                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Pembayaran</span>
                    <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                      {formatRupiah(
                        ((eventData.tiers?.find((t) => t.id === selectedTierId)?.price || eventData.price || 25000) * ticketQty)
                      )}
                    </span>
                  </div>

                  <button
                    onClick={handleOpenTicketCheckout}
                    disabled={isProcessingCheckout}
                    className="px-6 py-3 rounded-2xl bg-[#00D9FF] hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-black text-xs shadow-lg shadow-cyan-500/20 transition active:scale-95 flex items-center gap-2"
                  >
                    {isProcessingCheckout ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin text-slate-950" />
                        <span>Menyiapkan DANA...</span>
                      </>
                    ) : (
                      <>
                        <span>Lanjut Pembayaran DANA</span>
                        <span>→</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* TAB 4: PENDAFTARAN TIM (CETAS REGISTER) */}
        {/* --------------------------------------------------------------------- */}
        {activeTab === "register" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-black">
                <UserPlus className="h-3.5 w-3.5" />
                PENDAFTARAN KONTINGEN RESMI
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Daftarkan Pasukan ke {eventData.title}
              </h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Isi identitas pleton dan kontak pelatih. Tersedia opsi pembayaran Lunas atau DP (Down Payment).
              </p>
            </div>

            {registeredSuccess ? (
              <div className="p-6 sm:p-8 rounded-3xl border-2 border-emerald-400 bg-gradient-to-b from-emerald-950/40 via-slate-900 to-slate-900 space-y-5 text-center shadow-2xl">
                <div className="w-16 h-16 rounded-full bg-emerald-400/20 text-emerald-400 flex items-center justify-center mx-auto text-3xl">
                  ✓
                </div>
                <h3 className="text-xl font-black text-white">Pendaftaran Pasukan Berhasil!</h3>
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 max-w-md mx-auto text-left space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400">Kode Pendaftaran:</span>{" "}
                    <span className="font-mono font-bold text-cyan-400">{registeredSuccess.regId}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Nama Pleton:</span>{" "}
                    <span className="font-bold text-white">{registeredSuccess.teamName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Asal Sekolah:</span>{" "}
                    <span className="font-bold text-white">{registeredSuccess.school}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Biaya Terbayar:</span>{" "}
                    <span className="font-mono font-bold text-emerald-400">{formatRupiah(registeredSuccess.amountPaid)}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Tim panitia akan menghubungi nomor WhatsApp pelatih untuk verifikasi berkas dan Technical Meeting.
                </p>
                <button
                  onClick={() => setRegisteredSuccess(null)}
                  className="px-6 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition"
                >
                  Daftarkan Pleton Lain
                </button>
              </div>
            ) : (
              <div className="p-6 sm:p-8 rounded-3xl border border-white/10 bg-white/5 space-y-6 shadow-xl">
                {/* Level / Category Selector */}
                <div className="space-y-3">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                    1. Pilih Tingkatan / Kategori Lomba:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {getEffectiveRegistrationCategories(eventData).map((cat) => {
                      const isSelected = regLevel === cat.code;
                      return (
                        <div
                          key={cat.id}
                          onClick={() => setRegLevel(cat.code)}
                          className={`cursor-pointer p-3 rounded-2xl border-2 text-center transition ${
                            isSelected
                              ? "border-purple-500 bg-purple-500/20"
                              : "border-white/10 bg-white/5 hover:border-white/20"
                          }`}
                        >
                          <div className="font-black text-xs text-white">{cat.name}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Sisa: {cat.quotaRemaining} tim</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Team Form */}
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                    2. Data Pasukan & Sekolah:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nama Regu / Pleton *</label>
                      <input
                        type="text"
                        value={regTeamName}
                        onChange={(e) => setRegTeamName(e.target.value)}
                        placeholder="Contoh: Pasukan Jayakarta"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Asal Sekolah / Pangkalan *</label>
                      <input
                        type="text"
                        value={regSchool}
                        onChange={(e) => setRegSchool(e.target.value)}
                        placeholder="Contoh: SMAN 1 Jakarta"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nama Danton / Pelatih *</label>
                      <input
                        type="text"
                        value={regLeaderName}
                        onChange={(e) => setRegLeaderName(e.target.value)}
                        placeholder="Nama penanggung jawab"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nomor WhatsApp Pelatih *</label>
                      <input
                        type="tel"
                        value={regWhatsapp}
                        onChange={(e) => setRegWhatsapp(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Scheme / Free Registration Section */}
                {isFreeRegistration ? (
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                      3. Biaya Pendaftaran:
                    </label>
                    <div className="p-4 sm:p-5 rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center font-black text-lg shrink-0">
                          ✓
                        </div>
                        <div>
                          <div className="font-black text-sm text-white flex items-center gap-2">
                            <span>Bebas Biaya Pendaftaran</span>
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/30 border border-emerald-400/50 text-emerald-300 font-black uppercase tracking-wider">
                              100% GRATIS
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1">
                            Pendaftaran kontingen sekolah tidak dipungut biaya apapun (bebas biaya).
                          </div>
                        </div>
                      </div>
                      <div className="sm:text-right shrink-0">
                        <div className="text-2xl font-black font-mono text-emerald-400">Rp 0</div>
                        <div className="text-[10px] text-emerald-300 font-bold uppercase tracking-wider">BEBAS BIAYA</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <label className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                      3. Skema Biaya Pendaftaran:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        onClick={() => setRegPaymentScheme("LUNAS")}
                        className={`cursor-pointer p-4 rounded-2xl border-2 transition ${
                          regPaymentScheme === "LUNAS"
                            ? "border-emerald-400 bg-emerald-500/10"
                            : "border-white/10 bg-white/5"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-black text-xs text-white">Pembayaran Penuh (Lunas)</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">Resmi</span>
                        </div>
                        <div className="text-lg font-black font-mono text-emerald-400">
                          {formatRupiah(registrationPrice)}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">Langsung mengamankan nomor undian resmi kontingen.</p>
                      </div>

                      {eventData?.allowDownPayment && (
                        <div
                          onClick={() => setRegPaymentScheme("DP")}
                          className={`cursor-pointer p-4 rounded-2xl border-2 transition ${
                            regPaymentScheme === "DP"
                              ? "border-amber-400 bg-amber-500/10"
                              : "border-white/10 bg-white/5"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-black text-xs text-white">Down Payment (DP)</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">Fleksibel</span>
                          </div>
                          <div className="text-lg font-black font-mono text-amber-400">
                            {formatRupiah(eventData.minDownPaymentAmount || Math.round(registrationPrice / 2))}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">Kunci kuota sekarang, sisa pembayaran dapat dilunasi saat TM.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Registration CTA */}
                <button
                  onClick={handleRegistrationSubmit}
                  disabled={isProcessingCheckout}
                  className={`w-full py-3.5 rounded-2xl font-black text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 ${
                    isFreeRegistration
                      ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-600/30"
                      : "bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/25"
                  } disabled:opacity-60`}
                >
                  {isProcessingCheckout ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin text-white" />
                      <span>{isFreeRegistration ? "Mendaftarkan Kontingen..." : "Menyiapkan Pendaftaran DANA..."}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>{isFreeRegistration ? "Daftarkan Kontingen Sekarang (Gratis)" : "Daftarkan Kontingen via DANA"}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* TAB 5: LEADERBOARD NILAI & JUARA (CETAS LEADERBOARD) */}
        {/* --------------------------------------------------------------------- */}
        {activeTab === "leaderboard" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 p-6 sm:p-8 space-y-4 shadow-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                HASIL AKHIR PENJURIAN RESMI
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Klasemen Nilai &amp; Juara {eventData.title}
              </h2>
              <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                Tabel rekapitulasi peringkat nilai akhir resmi dan penetapan gelar juara lomba LKBB. Diperbarui secara terverifikasi oleh tim rekap dan dewan juri.
              </p>

              {/* Category Filter Pills (Per Tingkat) */}
              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-400">Pilih Tingkat:</span>
                {getEffectiveRegistrationCategories(eventData).map((cat) => {
                  const count = manualLeaderboard
                    .filter((r) => r.isPublished !== false)
                    .filter((r) => matchCat(r.category || r.level || "", cat.name)).length;
                  const isSelected = matchCat(effectiveLeaderboardCategory, cat.name) && effectiveLeaderboardCategory !== "ALL";
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setLeaderboardCategoryFilter(cat.name)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        isSelected
                          ? "bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-400/20 scale-105"
                          : "bg-white/10 text-slate-300 hover:bg-white/20"
                      }`}
                    >
                      <span>🏆 {cat.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isSelected ? "bg-slate-900 text-amber-300" : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {count} Juara
                      </span>
                    </button>
                  );
                })}
                <button
                  onClick={() => setLeaderboardCategoryFilter("ALL")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                    effectiveLeaderboardCategory === "ALL"
                      ? "bg-[#00D9FF] text-slate-950 font-black shadow-md shadow-cyan-400/20 scale-105"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  <span>🌐 Semua Tingkat</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      effectiveLeaderboardCategory === "ALL"
                        ? "bg-slate-900 text-[#00D9FF]"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {manualLeaderboard.filter((r) => r.isPublished !== false).length}
                  </span>
                </button>
              </div>
            </div>

            {/* Leaderboard Table / Cards */}
            <div className="rounded-3xl border border-white/10 bg-white/5 overflow-hidden shadow-xl">
              {filteredLeaderboard.length === 0 ? (
                <div className="py-16 text-center px-4 space-y-3">
                  <div className="w-16 h-16 rounded-full bg-white/5 text-amber-400 flex items-center justify-center mx-auto text-2xl">
                    🏆
                  </div>
                  <h4 className="text-base font-black text-white">
                    Klasemen Nilai {effectiveLeaderboardCategory !== "ALL" ? effectiveLeaderboardCategory : ""} Belum Dirilis
                  </h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Dewan juri dan panitia sedang merekapitulasi nilai akhir. Hasil juara resmi akan dipublikasikan di sini segera setelah perlombaan selesai.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredLeaderboard.map((row) => {
                    const isTop3 = row.rank <= 3;
                    return (
                      <div
                        key={row.id}
                        className={`p-4 sm:p-5 flex items-center justify-between gap-4 transition ${
                          isTop3 ? "bg-amber-500/10" : "hover:bg-white/5"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 shadow-md ${
                              row.rank === 1
                                ? "bg-amber-400 text-slate-950"
                                : row.rank === 2
                                ? "bg-slate-300 text-slate-950"
                                : row.rank === 3
                                ? "bg-amber-700 text-white"
                                : "bg-white/10 text-slate-300"
                            }`}
                          >
                            #{row.rank}
                          </span>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-xs sm:text-sm text-amber-300">
                                {row.awardTitle}
                              </span>
                              <span className="text-[10px] px-2 py-0.2 rounded bg-white/10 text-slate-300 font-bold">
                                {row.category || row.level}
                              </span>
                            </div>
                            <div className="font-bold text-sm text-white truncate mt-0.5">
                              {row.teamName || "Pasukan Paskibra"}
                            </div>
                            <div className="text-xs text-slate-400 truncate">{row.school}</div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base sm:text-lg font-black font-mono text-emerald-400">
                            {Number(row.totalScore ?? row.score ?? 0).toLocaleString("id-ID", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 2,
                            })} Poin
                          </div>
                          {(row.timeRecord || row.note || row.notes) && (
                            <span className="text-[10px] font-mono text-slate-400 block">
                              ⏱️ {row.timeRecord || row.note || row.notes}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* TAB 6: PORTAL PELATIH & PEMBERKASAN KONTINGEN */}
        {/* --------------------------------------------------------------------- */}
        {(activeTab === "coach" || activeTab === "info") && (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Header Banner */}
            <div className="p-6 sm:p-8 rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-black/40 to-black/60 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-400/30">
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>Portal Pelatih &amp; Official Pasukan</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white font-serif">
                    Pusat Juknis &amp; Pemberkasan Kontingen
                  </h2>
                  <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                    Unduh petunjuk teknis pelaksanaan lomba resmi, surat undangan delegasi sekolah, kelengkapan berkas biodata 16 personel, serta layanan pendampingan pelatih.
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  <a
                    href="https://wa.me/6281584682345?text=Halo%20Panitia%20LKBB%20Baravos,%20saya%20Pelatih/Official%20ingin%20konsultasi%20seputar%20Juknis%20dan%20Pemberkasan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition hover:scale-105 active:scale-95"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Hotline Pelatih WA</span>
                  </a>
                  <Link
                    href="/pelatih"
                    target="_blank"
                    className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Bilik Pelatih Privat</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Dokumen Resmi (PDF Langsung Unduh / Buka) */}
            <div className="p-6 sm:p-8 rounded-3xl border border-white/10 bg-white/5 space-y-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2 font-serif">
                <FileText className="h-5 w-5 text-amber-400" />
                <span>Dokumen Resmi LKBB Baravos</span>
              </h3>
              <p className="text-xs text-slate-300">
                Silakan unduh atau buka berkas PDF resmi berikut untuk dipelajari pelatih dan diajukan kepada pimpinan sekolah:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Juknis Resmi */}
                <div className="p-5 rounded-2xl border border-white/10 bg-black/40 flex flex-col justify-between space-y-4 hover:border-amber-500/40 transition">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">📄</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 font-black uppercase">
                        Resmi • Terverifikasi
                      </span>
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-white">Petunjuk Teknis (Juknis) Resmi LKBB 2026</h4>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        Memuat materi teknis PBB murni, variasi &amp; formasi, komandan pleton, ukuran arena 18x12m, pembagian waktu tampil (8 menit), dan tata tertib lomba.
                      </p>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">PDF • 864 KB • Terbit Resmi</div>
                  </div>

                  <a
                    href="/api/files/1794245405040_juknis_lkbb_baravos_2026__2__compressed.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition flex items-center justify-center gap-2 shadow-md shadow-amber-500/20"
                  >
                    <Download className="h-4 w-4" />
                    <span>Buka / Unduh Juknis Resmi (PDF)</span>
                  </a>
                </div>

                {/* Surat Undangan Resmi Delegasi Sekolah */}
                <div className="p-5 rounded-2xl border border-white/10 bg-black/40 flex flex-col justify-between space-y-4 hover:border-cyan-500/40 transition">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">📨</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 font-black uppercase">
                        Resmi • Berstempel
                      </span>
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-white">Surat Undangan Delegasi Sekolah</h4>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        Surat permohonan delegasi resmi dari panitia pelaksana untuk diajukan kepada Kepala Sekolah, Pembina Paskibra, dan Dinas Pendidikan terkait.
                      </p>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">PDF • 1.1 MB • Terbit Resmi</div>
                  </div>

                  <a
                    href="/api/files/1793313764024_surat_undangan_lkbb_baravos.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-md shadow-cyan-500/20"
                  >
                    <Download className="h-4 w-4" />
                    <span>Buka / Unduh Surat Undangan (PDF)</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Checklist Pemberkasan Kontingen */}
            <div className="p-6 sm:p-8 rounded-3xl border border-white/10 bg-white/5 space-y-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2 font-serif">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span>Format Berkas &amp; Persyaratan Kontingen</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Kelengkapan administrasi pasukan disiapkan oleh pelatih / official dan diserahkan dalam map biola saat Technical Meeting (TM) atau registrasi ulang hari-H:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                  <div className="text-amber-400 font-bold text-xs flex items-center gap-1.5">
                    <span>1. Biodata 16 Personel</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Daftar nama 1 Komandan Peleton (Danton), 15 Personel Inti, 1 Cadangan, dan 2 Pelatih/Official pendamping, dilengkapi pas foto 3x4 berseragam.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                  <div className="text-cyan-400 font-bold text-xs flex items-center gap-1.5">
                    <span>2. Surat Izin / Rekomendasi</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Surat tugas atau rekomendasi resmi bertanda tangan Kepala Sekolah dan berstempel basah dari institusi sekolah yang bersangkutan.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                  <div className="text-emerald-400 font-bold text-xs flex items-center gap-1.5">
                    <span>3. Kartu Pelajar / NISN</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Fotokopi kartu pelajar atau surat keterangan siswa aktif yang menyatakan seluruh personel merupakan peserta didik aktif sekolah tersebut.
                  </p>
                </div>
              </div>

              {/* Alur Pemberkasan Strip */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/40 via-black/40 to-black/40 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
                <div className="space-y-0.5">
                  <div className="font-black text-xs text-purple-300">Butuh Template Berkas / Konsultasi Langsung?</div>
                  <div className="text-[11px] text-slate-300">Tim Liaison Officer (LO) Pelatih siap membantu kelengkapan administrasi pasukan Anda.</div>
                </div>
                <a
                  href="https://wa.me/6281584682345?text=Halo%20LO%20Pelatih%20LKBB%20Baravos,%20saya%20ingin%20meminta%20format%20berkas%20biodata%20pasukan%20dan%20surat%20rekomendasi."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs shrink-0 transition flex items-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Chat LO Pelatih</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM DOCK (DEDICATED TO THIS EVENT - CETAS Mobile Dock) */}
      {/* ========================================================================= */}
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#071333]/95 backdrop-blur-xl border-t border-white/10 py-2.5 pb-safe px-2 flex items-center justify-around shadow-2xl">
        {[
          { id: "home", label: "Beranda", icon: Home },
          { id: "vote", label: "Vote", icon: Vote, badge: eventData?.status === "FINISHED" ? undefined : "LIVE" },
          { id: "tickets", label: "Tiket", icon: Ticket },
          { id: "register", label: "Daftar", icon: UserPlus },
          { id: "leaderboard", label: "Juara", icon: Trophy },
          { id: "coach", label: "Pelatih", icon: GraduationCap },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id || (item.id === "coach" && activeTab === "info");
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`flex flex-col items-center justify-center p-1.5 relative transition ${
                isActive ? "text-[#00D9FF] scale-105" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
              {item.badge && (
                <span className="absolute -top-1 -right-1 text-[7px] font-black px-1 rounded-full bg-rose-500 text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* DEDICATED EVENT FOOTER */}
      {/* ========================================================================= */}
      <footer className="mt-auto border-t border-white/10 bg-[#040A1C] py-8 px-4 sm:px-8 text-center text-xs text-slate-400 space-y-3">
        <div className="font-bold text-white">{eventData.title}</div>
        <p className="text-[11px] text-slate-500 max-w-md mx-auto">
          Portal turnamen ini diselenggarakan resmi oleh panitia pelaksana lomba dan didukung oleh sistem CETAS.
        </p>
        <div className="pt-2 text-[10px] text-slate-500">
          Powered by <strong className="text-slate-300">CETAS (Centralized Electronic Tournament &amp; Award System)</strong>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* MODAL: VOTE QUANTITY & VOTER FORM */}
      {/* ========================================================================= */}
      {votingModalCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#0C1B3E] border border-amber-500/40 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-xl">🗳️</span>
                <h3 className="text-base font-black text-white">Pilih Paket Dukungan Suara</h3>
              </div>
              <button
                onClick={() => setVotingModalCandidate(null)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Candidate summary */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-800 overflow-hidden shrink-0">
                <img
                  src={votingModalCandidate.photoUrl || votingModalCandidate.photo || "/mascot/ceti_transparent.png"}
                  alt={votingModalCandidate.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-black text-amber-400">
                    #{votingModalCandidate.candidateNumber || votingModalCandidate.number}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    {formatRupiah(getCandidatePrice(votingModalCandidate))} / vote
                  </span>
                </div>
                <div className="font-black text-sm text-white truncate">{votingModalCandidate.name}</div>
                <div className="text-xs text-slate-400 truncate">{votingModalCandidate.institution || votingModalCandidate.school}</div>
              </div>
            </div>

            {/* Package Selector */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-slate-300 block">Pilih Jumlah Suara:</label>
              <div className="grid grid-cols-3 gap-2">
                {[1, 5, 10, 25, 50, 100].map((count) => {
                  const price = count * getCandidatePrice(votingModalCandidate);
                  const isSelected = voteAmount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setVoteAmount(count)}
                      className={`p-2.5 rounded-xl border-2 text-center transition ${
                        isSelected
                          ? "border-amber-400 bg-amber-400/20 text-white font-black"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 font-bold"
                      }`}
                    >
                      <div className="text-sm font-black">{count} Vote</div>
                      <div className="text-[10px] text-amber-300 font-mono mt-0.5">{formatRupiah(price)}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Vote Input */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-slate-300 block">
                Atau Ketik Jumlah Suara Sendiri:
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={voteAmount > 0 ? voteAmount : ""}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setVoteAmount(isNaN(val) ? 0 : Math.max(1, Math.min(10000, val)));
                  }}
                  placeholder="Contoh: 3, 7, 15..."
                  className="w-full text-sm font-bold rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-amber-400 pr-16 font-mono"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-amber-400">
                  Suara
                </span>
              </div>
              {voteAmount > 0 && (
                <div className="flex items-center justify-between px-1 text-[11px]">
                  <span className="text-slate-400">
                    Total: {voteAmount} vote × {formatRupiah(getCandidatePrice(votingModalCandidate))}
                  </span>
                  <span className="font-mono font-black text-amber-400">
                    = {formatRupiah(voteAmount * getCandidatePrice(votingModalCandidate))}
                  </span>
                </div>
              )}
            </div>

            {/* Voter Data */}
            <div className="space-y-3 pt-2">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Nama Pemilih *</label>
                <input
                  type="text"
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Nomor WhatsApp *</label>
                <input
                  type="tel"
                  value={voterWhatsapp}
                  onChange={(e) => setVoterWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full text-xs rounded-xl border border-white/10 bg-black/40 p-2.5 text-white"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={() => handleOpenVoteCheckout(votingModalCandidate, voteAmount || 1)}
                disabled={isProcessingCheckout || !voteAmount || voteAmount <= 0}
                className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-xs shadow-lg shadow-amber-400/25 transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                {isProcessingCheckout ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin text-slate-950" />
                    <span>Menghubungkan ke DANA...</span>
                  </>
                ) : (
                  <>
                    <span>Bayar {formatRupiah((voteAmount || 1) * getCandidatePrice(votingModalCandidate))} via DANA</span>
                    <span>→</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DANA Payment Modal Component */}
      <DanaPaymentModal
        isOpen={checkoutModal.isOpen}
        onClose={() => setCheckoutModal((prev) => ({ ...prev, isOpen: false }))}
        onPaymentSuccess={handlePaymentSuccess}
        onSuccess={handlePaymentSuccess}
        orderNumber={checkoutModal.orderNumber}
        grossAmount={checkoutModal.grossAmount}
        orderType={checkoutModal.orderType}
        description={checkoutModal.description}
        customerName={checkoutModal.customerName}
        customerEmail={checkoutModal.customerEmail}
        customerPhone={checkoutModal.customerPhone}
        paymentUrl={checkoutModal.paymentUrl}
        items={checkoutModal.items}
      />

      {/* Floating Background Music Player: Mars Kasultanan Demak / Baravos (Langsung Nyala Otomatis) */}
      <EventBgmPlayer
        bgmUrl={eventData.bgmUrl || worldTheme.defaultBgmUrl}
        bgmTitle={eventData.bgmTitle || worldTheme.defaultBgmTitle}
        autoPlay={true}
      />
    </div>
  );
}
