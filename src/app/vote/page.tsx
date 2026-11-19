"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Award,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Heart,
  Users,
  Sparkles,
  School,
  GraduationCap,
  Medal,
  Calendar,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Search,
  Ticket,
  MapPin,
  Clock,
  Tag,
  Download,
  Printer,
  QrCode as QrIcon,
  Info,
  ExternalLink,
  Layers,
  UserCheck,
  Check,
  UserPlus,
  Trophy,
  Filter,
} from "lucide-react";
import { formatRupiah, formatDate } from "@/lib/utils";
import { DokuPaymentModal } from "@/components/doku-payment-modal";
import { playVoteNotificationSound } from "@/lib/sound";
import { getEventTheme, EventThemePreset } from "@/lib/event-theme";
import { createTicketQRString, generateQRCodeDataUrl } from "@/lib/ticket-security";
import {
  INITIAL_EVENT_VOTINGS,
  EventVotingConfig,
  VoteCategory,
  VoteCandidate,
  getStoredEventVotings,
  saveStoredEventVotings,
} from "@/lib/vote-unified-data";
import {
  INITIAL_UNIFIED_EVENTS,
  DEFAULT_MASCOT_URL,
  UnifiedEvent,
  UnifiedTicketTier,
  RegistrationCategoryQuota,
  ManualLeaderboardEntry,
  getEffectiveRegistrationCategories,
  getStoredEvents,
  saveStoredEvents,
  mergeEventsWithLocal,
} from "@/lib/events-unified-data";

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    snap?: any;
  }
}

interface IssuedTicket {
  ticketCode: string;
  eventName: string;
  tierName: string;
  holderName: string;
  holderEmail: string;
  date: string;
  location: string;
  qrDataUrl: string;
}

// Komponen Pembungkus Suspense untuk Next.js App Router
export default function VotePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-8">
          <div className="animate-pulse text-sm font-bold text-slate-500">
            Memuat Papan Event & Dashboard Cetas...
          </div>
        </div>
      }
    >
      <VotePageContent />
    </Suspense>
  );
}

function VotePageContent() {
  const searchParams = useSearchParams();

  // State data dari API
  const [eventVotings, setEventVotings] = useState<EventVotingConfig[]>([]);
  const [unifiedEvents, setUnifiedEvents] = useState<UnifiedEvent[]>([]);

  // State Hierarki Halaman (Event -> Kategori -> Peserta)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"VOTE" | "TICKETS" | "REGISTRATION" | "DETAILS" | "LEADERBOARD">("VOTE");

  // State Kategori Leaderboard (Voting & Nilai Resmi Juri)
  const [leaderboardCategoryFilter, setLeaderboardCategoryFilter] = useState<string>("FIRST");
  const [scoreLeaderboardCategoryFilter, setScoreLeaderboardCategoryFilter] = useState<string>("ALL");

  // Filter & Search di Level Katalog Event
  const [eventSearch, setEventSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<"ALL" | "VOTE" | "TICKETS" | "REG">("ALL");

  // Search di Level Peserta
  const [candidateSearch, setCandidateSearch] = useState("");

  // Voting Payment State
  const [selectedCandidate, setSelectedCandidate] = useState<VoteCandidate | null>(null);
  const [voteCount, setVoteCount] = useState<number>(5);
  const [voterName, setVoterName] = useState("");
  const [voterEmail, setVoterEmail] = useState("");
  const [voterPhone, setVoterPhone] = useState("");
  const [isLoadingVote, setIsLoadingVote] = useState(false);
  const [voteStatus, setVoteStatus] = useState<string | null>(null);
  const [liveVoteAlert, setLiveVoteAlert] = useState<{
    count: number;
    candidateName: string;
    candidateNumber: string;
    voterName: string;
  } | null>(null);

  // Ticketing Purchase State
  const [selectedTier, setSelectedTier] = useState<UnifiedTicketTier | null>(null);
  const [ticketQty, setTicketQty] = useState(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [isBuyingTicket, setIsBuyingTicket] = useState(false);
  const [issuedTicket, setIssuedTicket] = useState<IssuedTicket | null>(null);

  const [simulatorData, setSimulatorData] = useState<{
    orderNumber: string;
    grossAmount: number;
    customerName: string;
    orderType: "VOTE" | "TICKET";
    candidate?: VoteCandidate;
    voteCount?: number;
    invoiceUrl?: string;
    qrDataUrl?: string;
    qrContent?: string;
  } | null>(null);

  // Fetch initial data
  useEffect(() => {
    const localVotes = getStoredEventVotings();
    if (localVotes && localVotes.length > 0) setEventVotings(localVotes);

    const localEvents = getStoredEvents();
    if (localEvents && localEvents.length > 0) setUnifiedEvents(localEvents);

    // 1. Fetch Voting Configs with fresh bypass
    fetch(`/api/vote?fresh=1&t=${Date.now()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.eventVotings)) {
          setEventVotings(data.eventVotings);
          saveStoredEventVotings(data.eventVotings);
        }
      })
      .catch(() => {});

    // 2. Fetch Unified Events (Ticketing & Registration)
    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.events)) {
          setUnifiedEvents(data.events);
          saveStoredEvents(data.events);
        }
      })
      .catch(() => {});
  }, []);

  // Baca URL Search Params saat pertama kali load
  useEffect(() => {
    const urlEventId = searchParams.get("eventId");
    const urlCategory = searchParams.get("category");
    const urlTab = searchParams.get("tab");

    if (urlEventId) {
      setSelectedEventId(urlEventId);
    }
    if (urlCategory) {
      setSelectedCategoryId(urlCategory);
    }
    if (urlTab && ["VOTE", "TICKETS", "REGISTRATION", "DETAILS", "LEADERBOARD"].includes(urlTab.toUpperCase())) {
      setActiveTab(urlTab.toUpperCase() as "VOTE" | "TICKETS" | "REGISTRATION" | "DETAILS" | "LEADERBOARD");
    }
  }, [searchParams]);

  // Sinkronkan URL browser secara dinamis tanpa reload halaman
  const updateUrlHistory = (eventId: string | null, categoryId: string | null, tab: string) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (eventId) {
      url.searchParams.set("eventId", eventId);
      if (categoryId) {
        url.searchParams.set("category", categoryId);
      } else {
        url.searchParams.delete("category");
      }
      url.searchParams.set("tab", tab);
    } else {
      url.searchParams.delete("eventId");
      url.searchParams.delete("category");
      url.searchParams.delete("tab");
    }
    window.history.pushState({}, "", url.toString());
  };

  // -------------------------------------------------------------
  // PENGGABUNGAN DATA EVENT TERPADU (VOTING + TICKETING + REGISTRASI)
  // -------------------------------------------------------------
  const allEventsMap = new Map<string, {
    id: string;
    title: string;
    bannerUrl: string;
    mascotUrl?: string;
    themePreset: EventThemePreset;
    date: string;
    time: string;
    location: string;
    organizer: string;
    description: string;
    categories: VoteCategory[];
    tiers: UnifiedTicketTier[];
    isOpenTicketing: boolean;
    isOpenOnlineRegistration: boolean;
    quotaRemaining: number;
    registrationCategories: RegistrationCategoryQuota[];
    facilities: string[];
    manualLeaderboard?: ManualLeaderboardEntry[];
    slug?: string;
  }>();

  // Seed dari Unified Events
  unifiedEvents.forEach((ue) => {
    const safeTiers: UnifiedTicketTier[] =
      Array.isArray(ue.tiers) && ue.tiers.length > 0
        ? ue.tiers
        : [
            {
              id: `tier-${ue.id}-1`,
              name: "Tiket Reguler",
              price: Number(ue.price) || 50000,
              quotaTotal: Number(ue.quotaTotal) || 200,
              quotaRemaining: Number(ue.quotaRemaining) || 200,
              benefits: ue.facilities || ["E-Ticket QR Code Resmi"],
            },
          ];
    const regCats = getEffectiveRegistrationCategories(ue);
    allEventsMap.set(ue.id, {
      id: ue.id,
      title: ue.title,
      bannerUrl: ue.bannerUrl,
      mascotUrl: ue.mascotUrl || DEFAULT_MASCOT_URL,
      themePreset: ue.themePreset || "FLAME",
      date: ue.date,
      time: ue.time || "09:00 - 17:00 WIB",
      location: ue.location || "Venue Acara Cetas",
      organizer: ue.organizer || "Cetas Official",
      description: ue.description || "Acara resmi di platform Cetas Ecosystem.",
      categories: [],
      tiers: safeTiers,
      isOpenTicketing: ue.isOpenTicketing !== false,
      isOpenOnlineRegistration: Boolean(ue.isOpenOnlineRegistration),
      quotaRemaining: regCats.reduce((s, c) => s + c.quotaRemaining, 0) || ue.quotaRemaining || 200,
      registrationCategories: regCats,
      facilities: ue.facilities || [],
      manualLeaderboard: ue.manualLeaderboard || [],
      slug: ue.slug || ue.id,
    });
  });

  // Gabungkan dengan Event Voting Config (cocokkan berdasarkan eventId atau judul)
  eventVotings.forEach((ev) => {
    const existing =
      allEventsMap.get(ev.eventId) ||
      Array.from(allEventsMap.values()).find(
        (item) => item.title.trim().toLowerCase() === ev.eventTitle.trim().toLowerCase()
      );
    if (existing) {
      existing.categories = ev.categories || [];
      if (ev.bannerUrl && !existing.bannerUrl) existing.bannerUrl = ev.bannerUrl;
      if (ev.mascotUrl && !existing.mascotUrl) existing.mascotUrl = ev.mascotUrl;
      if (ev.themePreset) existing.themePreset = ev.themePreset;
    } else {
      allEventsMap.set(ev.eventId, {
        id: ev.eventId,
        title: ev.eventTitle,
        bannerUrl: ev.bannerUrl,
        mascotUrl: ev.mascotUrl || DEFAULT_MASCOT_URL,
        themePreset: ev.themePreset || "GOLDEN",
        date: ev.eventDate,
        time: "09:00 - 17:00 WIB",
        location: "Venue Resmi Cetas",
        organizer: "Panitia Pelaksana",
        description: `Bilik pemilihan resmi untuk ${ev.eventTitle}.`,
        categories: ev.categories || [],
        tiers: [],
        isOpenTicketing: false,
        isOpenOnlineRegistration: false,
        quotaRemaining: 0,
        registrationCategories: [],
        facilities: ["Bilik Voting Digital", "Verifikasi DOKU Gateway Realtime"],
        manualLeaderboard: [],
        slug: ev.eventId,
      });
    }
  });

  const mergedEventsList = Array.from(allEventsMap.values());

  // Event yang sedang aktif dipilih
  const activeEvent = selectedEventId ? allEventsMap.get(selectedEventId) || null : null;
  const activeTheme = getEventTheme(activeEvent?.themePreset);

  // Kategori aktif dalam event terpilih
  const activeCategory =
    activeEvent && selectedCategoryId
      ? activeEvent.categories.find((c) => c.id === selectedCategoryId) || null
      : null;

  // -------------------------------------------------------------
  // FILTERING LOGIC KATALOG EVENT (LEVEL 1)
  // -------------------------------------------------------------
  const filteredEvents = mergedEventsList.filter((ev) => {
    const matchSearch =
      ev.title.toLowerCase().includes(eventSearch.toLowerCase()) ||
      ev.organizer.toLowerCase().includes(eventSearch.toLowerCase()) ||
      ev.location.toLowerCase().includes(eventSearch.toLowerCase());

    if (!matchSearch) return false;
    if (eventFilter === "VOTE") return ev.categories.length > 0;
    if (eventFilter === "TICKETS") return ev.isOpenTicketing;
    if (eventFilter === "REG") return ev.isOpenOnlineRegistration;
    return true;
  });

  // -------------------------------------------------------------
  // HANDLERS NAVIGASI
  // -------------------------------------------------------------
  const handleSelectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    setSelectedCategoryId(null);
    setActiveTab("VOTE");
    updateUrlHistory(eventId, null, "VOTE");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackToAllEvents = () => {
    setSelectedEventId(null);
    setSelectedCategoryId(null);
    updateUrlHistory(null, null, "VOTE");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setLeaderboardCategoryFilter(categoryId);
    updateUrlHistory(selectedEventId, categoryId, activeTab);
    window.scrollTo({ top: 250, behavior: "smooth" });
  };

  const handleBackToCategories = () => {
    setSelectedCategoryId(null);
    updateUrlHistory(selectedEventId, null, activeTab);
  };

  const handleChangeTab = (tab: "VOTE" | "TICKETS" | "REGISTRATION" | "DETAILS" | "LEADERBOARD") => {
    setActiveTab(tab);
    updateUrlHistory(selectedEventId, selectedCategoryId, tab);
  };

  // -------------------------------------------------------------
  // LOGIKA PEMBAYARAN VOTE (DOKU GATEWAY - TANPA DISKON)
  // -------------------------------------------------------------
  const candidateCategory =
    activeCategory ||
    (selectedCandidate && activeEvent
      ? activeEvent.categories.find((c) => c.id === selectedCandidate.categoryId) || activeEvent.categories[0]
      : null);
  const pricePerVote = selectedCandidate?.pricePerVote || candidateCategory?.pricePerVote || activeCategory?.pricePerVote || 2000;
  const safeVoteCount = Math.max(1, voteCount);
  const currentPackagePrice = safeVoteCount * pricePerVote;

  const handlePayVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate || !activeEvent || !candidateCategory) return;

    setIsLoadingVote(true);
    setVoteStatus(null);

    const safePhone = voterPhone?.trim() || "081234567890";

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "VOTE",
          customerName: voterName.trim(),
          customerEmail: voterEmail.trim() || "voter@cetas.id",
          customerPhone: safePhone,
          items: [
            {
              id: selectedCandidate.id,
              name: `Voting (${safeVoteCount} Suara) #${selectedCandidate.candidateNumber} ${selectedCandidate.name}`,
              quantity: safeVoteCount,
              price: pricePerVote,
              eventId: activeEvent.id,
              categoryId: candidateCategory.id,
              categoryTitle: candidateCategory.title,
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || data.errors?.[0]?.message || "Gagal memproses checkout pembayaran");
      }

      // Direct API: Langsung buka modal pembayaran DOKU di layar (Zero Redirect)
      const cand = selectedCandidate;
      const count = safeVoteCount;
      setSelectedCandidate(null);
      setSimulatorData({
        orderNumber: data.orderNumber,
        grossAmount: currentPackagePrice,
        customerName: voterName.trim(),
        orderType: "VOTE",
        candidate: cand,
        voteCount: count,
        invoiceUrl: data.paymentUrl || data.invoiceUrl,
        qrDataUrl: data.qrDataUrl,
        qrContent: data.qrContent,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setVoteStatus(`Error: ${msg}`);
    } finally {
      setIsLoadingVote(false);
    }
  };

  const applySuccessfulVote = () => {
    const targetCandidate = simulatorData?.candidate || selectedCandidate;
    const addedVotes = simulatorData?.voteCount || safeVoteCount;
    if (!targetCandidate || !activeEvent || !activeCategory) return;

    // 1. Putar efek suara notifikasi masuk
    playVoteNotificationSound();

    // 2. Munculkan Toast Notifikasi Vote Masuk
    setLiveVoteAlert({
      count: addedVotes,
      candidateName: targetCandidate.name,
      candidateNumber: targetCandidate.candidateNumber,
      voterName: simulatorData?.customerName || voterName || "Voter Publik",
    });

    // Otomatis tutup toast setelah 7 detik
    setTimeout(() => {
      setLiveVoteAlert(null);
    }, 7000);

    // Update in-memory / state & localStorage
    setEventVotings((prev) => {
      const next = prev.map((ev) => {
        if (ev.eventId !== activeEvent.id) return ev;
        return {
          ...ev,
          categories: ev.categories.map((cat) => {
            if (cat.id !== activeCategory.id) return cat;
            return {
              ...cat,
              candidates: cat.candidates.map((cand) =>
                cand.id === targetCandidate.id
                  ? { ...cand, totalVotes: cand.totalVotes + addedVotes }
                  : cand
              ),
            };
          }),
        };
      });
      saveStoredEventVotings(next);
      return next;
    });

    // Call API update with secure RECORD_VOTE
    fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_VOTE",
        eventId: activeEvent.id,
        categoryId: activeCategory.id,
        candidateId: targetCandidate.id,
        addedVotes: addedVotes,
        orderNumber: simulatorData?.orderNumber || `VOTE-${Date.now()}`,
        voterName: simulatorData?.customerName || voterName || "Voter Publik Cetas",
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.eventVotings)) {
          setEventVotings(data.eventVotings);
          saveStoredEventVotings(data.eventVotings);
        }
      })
      .catch(() => {});

    setVoteStatus(`Terima kasih! ${addedVotes} Vote telah berhasil ditambahkan untuk #${targetCandidate.candidateNumber} ${targetCandidate.name}.`);
    setSimulatorData(null);
  };

  // -------------------------------------------------------------
  // LOGIKA PEMBELIAN TIKET (TICKETING)
  // -------------------------------------------------------------
  const generateTicketPass = async (tier: UnifiedTicketTier) => {
    if (!activeEvent) return;
    const ticketCode = `CETAS-TCK-${Math.floor(100000 + Math.random() * 900000)}`;
    const qrString = createTicketQRString({
      ticketCode,
      eventId: activeEvent.id,
      tierId: tier.id,
      issuedAt: Date.now(),
    });
    const qrDataUrl = await generateQRCodeDataUrl(qrString);

    try {
      const evRes = await fetch("/api/events", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REDUCE_TICKET_QUOTA",
          id: activeEvent.id,
          tierId: tier.id,
          quantity: ticketQty,
        }),
      });
      const evData = await evRes.json();
      if (evData.success && Array.isArray(evData.events)) {
        setUnifiedEvents(evData.events);
        saveStoredEvents(evData.events);
      }
    } catch {}

    try {
      await fetch("/api/attendees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: buyerName,
          email: buyerEmail,
          phone: buyerPhone || "-",
          institution: `Pemegang Tiket (${tier.name} x${ticketQty})`,
          category: tier.name,
          eventId: activeEvent.id,
          eventName: activeEvent.title,
          eventDate: activeEvent.date,
          eventLocation: activeEvent.location,
          notes: `Kode Tiket: ${ticketCode}`,
        }),
      });
    } catch {}

    setIssuedTicket({
      ticketCode,
      eventName: activeEvent.title,
      tierName: `${tier.name} (${ticketQty} Tiket)`,
      holderName: buyerName,
      holderEmail: buyerEmail,
      date: activeEvent.date,
      location: activeEvent.location,
      qrDataUrl,
    });
  };

  const handleBuyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTier || !activeEvent) return;

    setIsBuyingTicket(true);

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
              id: selectedTier.id,
              name: `${activeEvent.title} - ${selectedTier.name}`,
              quantity: ticketQty,
              price: selectedTier.price,
              eventId: activeEvent.id,
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Gagal membuat transaksi tiket");
      }

      // Direct API: Langsung buka modal pembayaran DOKU di layar (Zero Redirect)
      setSimulatorData({
        orderNumber: data.orderNumber,
        grossAmount: selectedTier.price * ticketQty,
        customerName: buyerName,
        orderType: "TICKET",
        invoiceUrl: data.paymentUrl || data.invoiceUrl,
        qrDataUrl: data.qrDataUrl,
        qrContent: data.qrContent,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Kesalahan koneksi";
      alert(msg);
    } finally {
      setIsBuyingTicket(false);
    }
  };

  const applySuccessfulTicket = async () => {
    if (!selectedTier) return;
    await generateTicketPass(selectedTier);
    setSelectedTier(null);
    setSimulatorData(null);
  };

  const getCategoryIcon = (title: string) => {
    const t = title.toLowerCase();
    if (t.includes("smp") || t.includes("mts")) return <School className="h-4 w-4" />;
    if (t.includes("sma") || t.includes("smk")) return <GraduationCap className="h-4 w-4" />;
    return <Medal className="h-4 w-4" />;
  };

  return (
    <div className="min-h-screen bg-[#06132E] text-white pb-28 sm:pb-20">
      {/* ============================================================= */}
      {/* KONDISI 1: HALAMAN KATALOG EVENT (LEVEL 1: PILIH DULU EVENT)  */}
      {/* ============================================================= */}
      {!activeEvent ? (
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
          {/* Header Banner Katalog */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold bg-[#00D9FF]/15 text-[#00D9FF] border border-[#00D9FF]/30 shadow-sm backdrop-blur-md">
              <Sparkles className="h-4 w-4 text-[#00D9FF]" />
              Direktori Resmi CETAS - Centralized Electronic Tournament & Award System
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight drop-shadow-md">
              Papan Event &amp; Pemilihan Favorit
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl mx-auto">
              Pilih event di bawah untuk langsung masuk ke <strong className="text-[#00D9FF]">Dashboard Resmi Event Tersebut</strong> yang memuat bilik voting multi-kategori, pembelian tiket masuk resmi, serta pendaftaran peserta online.
            </p>
          </div>

          {/* Search Bar & Filter Chips */}
          <div className="rounded-3xl border border-blue-500/25 bg-[#08183A]/90 backdrop-blur-xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:max-w-md">
                <input
                  type="text"
                  placeholder="Cari event (nama acara, tema, lokasi, atau EO)..."
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  className="w-full rounded-2xl border border-blue-400/30 bg-[#030A1A] pl-10 pr-4 py-3 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00D9FF]"
                />
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#00D9FF]" />
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                {[
                  { id: "ALL", label: `Semua Event (${mergedEventsList.length})` },
                  { id: "VOTE", label: "🗳️ Buka Bilik Voting" },
                  { id: "TICKETS", label: "🎟️ Tiket Tersedia" },
                  { id: "REG", label: "📝 Pendaftaran Buka" },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => setEventFilter(chip.id as typeof eventFilter)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                      eventFilter === chip.id
                        ? "bg-gradient-to-r from-[#00D9FF] to-[#006BFF] text-slate-950 font-black shadow-md"
                        : "bg-blue-950/70 hover:bg-blue-900/60 text-slate-200 border border-blue-400/20"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grid Katalog Event */}
          {filteredEvents.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-blue-400/30 p-16 text-center space-y-3 bg-[#08183A]/60">
              <Calendar className="h-10 w-10 text-cyan-400/50 mx-auto" />
              <div className="text-base font-bold text-white">
                {mergedEventsList.length === 0 ? "Belum ada event atau bilik pemilihan aktif saat ini" : "Tidak ada event yang cocok dengan pencarian Anda"}
              </div>
              <p className="text-xs text-slate-300 max-w-sm mx-auto">
                {mergedEventsList.length === 0 ? "Event, kategori voting, dan peserta dapat ditambahkan langsung melalui Lingkup Kerja Admin." : "Silakan ganti kata kunci atau reset filter pencarian di atas."}
              </p>
              {mergedEventsList.length === 0 && (
                <div className="pt-2">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00D9FF] to-[#006BFF] text-slate-950 font-black text-xs shadow-md transition hover:scale-105"
                  >
                    Buka Lingkup Kerja Admin →
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((ev) => {
                const evTheme = getEventTheme(ev.themePreset);
                const totalCandidates = ev.categories.reduce(
                  (sum, c) => sum + (c.candidates?.length || 0),
                  0
                );
                const totalVotes = ev.categories.reduce(
                  (sum, c) => sum + (c.candidates?.reduce((s, cand) => s + cand.totalVotes, 0) || 0),
                  0
                );

                return (
                  <div
                    key={ev.id}
                    className="group rounded-3xl border border-blue-500/25 bg-[#08183A]/90 overflow-hidden shadow-lg hover:shadow-cyan-500/15 hover:border-[#00D9FF]/50 transition-all duration-300 flex flex-col justify-between"
                  >
                    {/* Event Banner */}
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                      <img
                        src={ev.bannerUrl}
                        alt={ev.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#08183A] via-transparent to-black/20" />

                      {/* Theme Tag Floating */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full shadow-md ${evTheme.badgeClass}`}>
                          {evTheme.name}
                        </span>
                      </div>

                      {/* Feature Tags Floating */}
                      <div className="absolute bottom-3 left-3 right-3 flex items-center gap-1.5 flex-wrap">
                        {ev.categories.length > 0 && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 shadow">
                            🗳️ {ev.categories.length} Kategori Vote
                          </span>
                        )}
                        {ev.isOpenTicketing && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 shadow">
                            🎟️ Tiket Buka
                          </span>
                        )}
                        {ev.isOpenOnlineRegistration && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#00D9FF] text-slate-950 shadow">
                            📝 Registrasi Buka
                          </span>
                        )}
                      </div>

                      {/* Floating Mascot */}
                      {ev.mascotUrl && (
                        <img
                          src={ev.mascotUrl}
                          alt="Maskot Event"
                          className="absolute -bottom-1 right-2 w-14 h-14 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] z-10 pointer-events-none group-hover:scale-110 transition-transform duration-300"
                        />
                      )}
                    </div>

                    {/* Card Content */}
                    <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <h3 className="text-base font-black text-white line-clamp-2 leading-snug group-hover:text-[#00D9FF] transition-colors">
                          {ev.title}
                        </h3>
                        <p className="text-[11px] text-cyan-200/70 line-clamp-1">
                          Oleh {ev.organizer}
                        </p>

                        <div className="pt-2 border-t border-blue-500/20 space-y-1 text-xs text-slate-200 font-medium">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-[#00D9FF] shrink-0" />
                            <span>{ev.date}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 text-[#00D9FF] shrink-0" />
                            <span className="line-clamp-1">{ev.location}</span>
                          </div>
                        </div>
                      </div>

                      {/* Stats Box */}
                      <div className="rounded-2xl bg-[#050E24] p-3 border border-blue-500/20 grid grid-cols-2 gap-2 text-center text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase">
                            Peserta Lomba
                          </span>
                          <span className="text-sm font-black text-white">
                            {totalCandidates} Peserta
                          </span>
                        </div>
                        <div className="border-l border-blue-500/20">
                          <span className="text-[10px] text-slate-400 font-bold block uppercase">
                            Total Suara Sah
                          </span>
                          <span className="text-sm font-black text-[#00D9FF] font-mono">
                            {totalVotes.toLocaleString("id-ID")}
                          </span>
                        </div>
                      </div>

                      {/* Action Button: Buka Dashboard Event */}
                      <button
                        onClick={() => handleSelectEvent(ev.id)}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-md flex items-center justify-center gap-1.5 transition active:scale-98 ${evTheme.buttonClass}`}
                      >
                        Buka Dashboard Event
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ============================================================= */
        /* KONDISI 2: DASHBOARD RESMI EVENT TERPILIH (EVENT HUB)         */
        /* ============================================================= */
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
          {/* Top Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-slate-200 dark:border-slate-800">
            <button
              onClick={handleBackToAllEvents}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Semua Event
            </button>

            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="hidden sm:inline">Ekosistem Cetas &rarr;</span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                Dashboard Resmi: {activeEvent.title}
              </span>
            </div>
          </div>

          {/* Hero Banner Dashboard Event */}
          <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-white shadow-xl min-h-[260px] sm:min-h-[300px]">
            <div className="relative h-64 sm:h-72 w-full overflow-hidden">
              <img
                src={activeEvent.bannerUrl}
                alt={activeEvent.title}
                className="w-full h-full object-cover opacity-45"
              />
              <div className={`absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent`} />
            </div>

            {/* FLOATING HERO MASCOT (Referenced from cetas.id hero-mascot) */}
            {activeEvent.mascotUrl && (
              <div className="absolute right-4 sm:right-8 md:right-12 bottom-0 z-10 pointer-events-none select-none flex items-end">
                <img
                  src={activeEvent.mascotUrl}
                  alt="Maskot Event"
                  className="w-32 h-32 sm:w-44 sm:h-44 md:w-56 md:h-56 lg:w-64 lg:h-64 object-contain object-bottom drop-shadow-[0_15px_30px_rgba(0,0,0,0.65)] hover:scale-105 transition-transform"
                />
              </div>
            )}

            <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-end space-y-3 pr-28 sm:pr-48 md:pr-64">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] font-extrabold uppercase px-3 py-1 rounded-full shadow-md ${activeTheme.badgeClass}`}>
                  {activeTheme.name}
                </span>
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ● Event Resmi Cetas
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                {activeEvent.title}
              </h1>

              <div className="flex items-center gap-4 sm:gap-6 text-xs text-slate-300 flex-wrap pt-1">
                <div className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-orange-400" />
                  <span>{activeEvent.organizer}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-orange-400" />
                  <span>{activeEvent.date}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-orange-400" />
                  <span>{activeEvent.time}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-orange-400" />
                  <span>{activeEvent.location}</span>
                </div>
              </div>
            </div>
          </div>

          {/* TAB NAVIGASI DASHBOARD EVENT: VOTING, TIKETING, REGISTRASI, DETAIL */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
            <button
              onClick={() => handleChangeTab("VOTE")}
              className={`px-5 py-3 rounded-2xl text-xs font-black transition shrink-0 flex items-center gap-2 ${
                activeTab === "VOTE"
                  ? `${activeTheme.buttonClass} shadow-md`
                  : "bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
              }`}
            >
              <Award className="h-4 w-4" />
              Bilik Voting ({activeEvent.categories.length} Kategori)
            </button>

            <button
              onClick={() => handleChangeTab("TICKETS")}
              className={`px-5 py-3 rounded-2xl text-xs font-black transition shrink-0 flex items-center gap-2 ${
                activeTab === "TICKETS"
                  ? `${activeTheme.buttonClass} shadow-md`
                  : "bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
              }`}
            >
              <Ticket className="h-4 w-4" />
              Beli Tiket Masuk ({activeEvent.tiers.length} Tiket)
            </button>

            <button
              onClick={() => handleChangeTab("REGISTRATION")}
              className={`px-5 py-3 rounded-2xl text-xs font-black transition shrink-0 flex items-center gap-2 ${
                activeTab === "REGISTRATION"
                  ? `${activeTheme.buttonClass} shadow-md`
                  : "bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
              }`}
            >
              <UserCheck className="h-4 w-4" />
              Pendaftaran Peserta ({activeEvent.isOpenOnlineRegistration ? "Buka" : "Info"})
            </button>

            <button
              onClick={() => handleChangeTab("DETAILS")}
              className={`px-5 py-3 rounded-2xl text-xs font-black transition shrink-0 flex items-center gap-2 ${
                activeTab === "DETAILS"
                  ? `${activeTheme.buttonClass} shadow-md`
                  : "bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
              }`}
            >
              <Info className="h-4 w-4" />
              Detail & Fasilitas Acara
            </button>

            <button
              onClick={() => handleChangeTab("LEADERBOARD")}
              className={`px-5 py-3 rounded-2xl text-xs font-black transition shrink-0 flex items-center gap-2 ${
                activeTab === "LEADERBOARD"
                  ? `${activeTheme.buttonClass} shadow-md`
                  : "bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
              }`}
            >
              <Trophy className="h-4 w-4" />
              Leaderboard Nilai & Juara ({activeEvent.manualLeaderboard?.filter(r => r.isPublished !== false).length || 0})
            </button>
          </div>

          {/* ============================================================= */}
          {/* KONTEN TAB 1: BILIK VOTING (LEADERBOARD VOTING PALING ATAS!)  */}
          {/* ============================================================= */}
          {activeTab === "VOTE" && (() => {
            const allActiveCandidates = activeEvent.categories.flatMap((cat) =>
              (cat.candidates || []).map((c) => ({
                ...c,
                categoryTitle: cat.title,
                categoryId: cat.id,
                pricePerVote: cat.pricePerVote,
              }))
            );

            // Filter tingkat untuk Bilik Leaderboard E-Voting:
            // Otomatis prioritaskan kategori pertama event (misal Tingkat SD/MI), atau activeCategory jika sedang dipilih
            const effectiveLeaderboardCatId =
              leaderboardCategoryFilter === "FIRST"
                ? (activeCategory?.id || activeEvent.categories[0]?.id || "ALL")
                : leaderboardCategoryFilter;

            const isAllCategories = effectiveLeaderboardCatId === "ALL";
            const selectedCategoryObj = !isAllCategories
              ? activeEvent.categories.find((c) => c.id === effectiveLeaderboardCatId)
              : null;

            const candidatesToRank = isAllCategories
              ? allActiveCandidates
              : (selectedCategoryObj?.candidates || []).map((c) => ({
                  ...c,
                  categoryTitle: selectedCategoryObj?.title || "",
                  categoryId: selectedCategoryObj?.id || "",
                  pricePerVote: selectedCategoryObj?.pricePerVote || 2000,
                }));

            const rankedActiveCandidates = [...candidatesToRank].sort(
              (a, b) => (b.totalVotes || 0) - (a.totalVotes || 0)
            );
            const totalVotesInActiveCategory = candidatesToRank.reduce(
              (sum, c) => sum + (c.totalVotes || 0),
              0
            );
            const totalVotesInActiveEvent = allActiveCandidates.reduce(
              (sum, c) => sum + (c.totalVotes || 0),
              0
            );

            return (
              <div className="space-y-8">
                {/* 🏆 LEADERBOARD VOTING PALING ATAS (ISOLASI PER TINGKAT) */}
                <div className="rounded-3xl border border-blue-500/30 bg-[#08183A]/95 p-5 sm:p-8 shadow-2xl space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-500/20">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-black">
                        <Trophy className="h-3.5 w-3.5 text-amber-400" />
                        LIVE LEADERBOARD E-VOTING
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black text-white">
                        Klasemen Suara Terfavorit: {isAllCategories ? "Semua Tingkat" : (selectedCategoryObj?.title || activeEvent.title)}
                      </h2>
                      <p className="text-xs text-slate-300">
                        Peringkat real-time dihitung otomatis setiap suara voting terverifikasi lunas di DOKU Checkout.
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        {isAllCategories ? "Total Suara Keseluruhan" : `Total Suara ${selectedCategoryObj?.title || "Tingkat"}`}
                      </span>
                      <span className="text-2xl sm:text-3xl font-black text-[#00D9FF] font-mono">
                        {totalVotesInActiveCategory.toLocaleString("id-ID")} <span className="text-xs text-slate-300">Suara</span>
                      </span>
                    </div>
                  </div>

                  {/* TAB PILIHAN TINGKAT / DIVISI LEADERBOARD */}
                  {activeEvent.categories.length > 1 && (
                    <div className="pt-1">
                      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                        <span className="text-xs font-bold text-slate-400 shrink-0 flex items-center gap-1">
                          <Filter className="h-3.5 w-3.5 text-amber-400" /> Pilih Tingkat:
                        </span>
                        {activeEvent.categories.map((cat) => {
                          const isSelected = effectiveLeaderboardCatId === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setLeaderboardCategoryFilter(cat.id)}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition shrink-0 flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20 scale-105"
                                  : "bg-blue-950/60 text-slate-300 hover:bg-blue-900/60 border border-blue-500/20"
                              }`}
                            >
                              <span>🏆 {cat.title}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                                  isSelected
                                    ? "bg-slate-900 text-amber-300"
                                    : "bg-blue-900 text-slate-300"
                                }`}
                              >
                                {cat.candidates?.length || 0} Tim
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => setLeaderboardCategoryFilter("ALL")}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition shrink-0 flex items-center gap-1.5 ${
                            effectiveLeaderboardCatId === "ALL"
                              ? "bg-[#00D9FF] text-slate-950 shadow-md shadow-cyan-400/20 scale-105"
                              : "bg-blue-950/60 text-slate-300 hover:bg-blue-900/60 border border-blue-500/20"
                          }`}
                        >
                          <span>🌐 Semua Tingkat</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                              effectiveLeaderboardCatId === "ALL"
                                ? "bg-slate-900 text-[#00D9FF]"
                                : "bg-blue-900 text-slate-300"
                            }`}
                          >
                            {allActiveCandidates.length}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Championship Podium (Mimbar Kejuaraan 2 - 1 - 3, Tetap 3 Kolom di Smartphone) */}
                  {rankedActiveCandidates.length > 0 ? (
                    <div className="pt-2">
                      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4 max-w-4xl mx-auto">
                        {/* PODIUM #2: JUARA 2 (Perak - Sisi Kiri) */}
                        <div className="flex flex-col items-center">
                          {rankedActiveCandidates[1] ? (
                            <div className="w-full p-2 sm:p-4 rounded-2xl bg-gradient-to-b from-slate-400/20 via-slate-800/40 to-slate-900/60 border border-slate-400/60 shadow-lg flex flex-col justify-between mb-2">
                              <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                                <span className="text-[9px] sm:text-xs font-black px-1.5 sm:px-2.5 py-0.5 rounded-full bg-slate-300 text-slate-950 flex items-center gap-1 shadow-xs">
                                  <span>🥈</span>
                                  <span className="hidden sm:inline">JUARA 2</span>
                                  <span className="sm:hidden">#2</span>
                                </span>
                                <span className="font-mono text-[9px] sm:text-xs font-black text-slate-300">
                                  #{rankedActiveCandidates[1].candidateNumber}
                                </span>
                              </div>

                              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-2.5 text-center sm:text-left">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-slate-800 overflow-hidden shrink-0 border border-slate-400/40 shadow-xs">
                                  <img
                                    src={rankedActiveCandidates[1].photoUrl || "/mascot/ceti_transparent.png"}
                                    alt={rankedActiveCandidates[1].name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-black text-[11px] sm:text-sm text-white truncate leading-tight">
                                    {rankedActiveCandidates[1].name}
                                  </h4>
                                  <p className="text-[9px] sm:text-xs text-slate-300 truncate">
                                    {rankedActiveCandidates[1].institution}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-2 sm:mt-3 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1.5">
                                <div>
                                  <span className="text-[8px] sm:text-[10px] text-slate-400 block">Suara</span>
                                  <span className="text-xs sm:text-base font-black text-slate-200 font-mono">
                                    {rankedActiveCandidates[1].totalVotes.toLocaleString("id-ID")}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedCandidate(rankedActiveCandidates[1])}
                                  className="w-full sm:w-auto px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-200 hover:bg-white text-slate-950 text-[10px] sm:text-xs font-black transition active:scale-95 shadow-sm"
                                >
                                  + Vote
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="w-full h-20 rounded-2xl border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500 mb-2">
                              Posisi #2
                            </div>
                          )}

                          {/* Balok Mimbar Juara 2 (Perak) */}
                          <div className="w-full h-16 sm:h-24 rounded-t-2xl bg-gradient-to-t from-slate-900 via-slate-700 to-slate-400 border-t-2 border-x-2 border-slate-300 shadow-lg flex flex-col items-center justify-center text-slate-100">
                            <span className="text-2xl sm:text-4xl font-black font-serif drop-shadow-md">2</span>
                            <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-slate-300">PERAK</span>
                          </div>
                        </div>

                        {/* PODIUM #1: JUARA 1 (Emas - Tengah, Paling Menonjol) */}
                        <div className="flex flex-col items-center">
                          {rankedActiveCandidates[0] && (
                            <div className="w-full p-2.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-amber-500/25 via-amber-950/40 to-slate-900/80 border-2 border-amber-400 shadow-2xl shadow-amber-500/20 flex flex-col justify-between mb-2 sm:scale-105 z-10">
                              <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                                <span className="text-[9px] sm:text-xs font-black px-2 sm:px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 flex items-center gap-1 shadow-sm">
                                  <span>👑</span>
                                  <span className="hidden sm:inline">JUARA 1</span>
                                  <span className="sm:hidden">#1</span>
                                </span>
                                <span className="font-mono text-[9px] sm:text-xs font-black text-amber-300">
                                  #{rankedActiveCandidates[0].candidateNumber}
                                </span>
                              </div>

                              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 text-center sm:text-left">
                                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-slate-800 overflow-hidden shrink-0 border-2 border-amber-400 shadow-md">
                                  <img
                                    src={rankedActiveCandidates[0].photoUrl || "/mascot/ceti_transparent.png"}
                                    alt={rankedActiveCandidates[0].name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-black text-xs sm:text-base text-amber-300 truncate leading-tight">
                                    {rankedActiveCandidates[0].name}
                                  </h4>
                                  <p className="text-[10px] sm:text-xs text-slate-200 truncate font-semibold">
                                    {rankedActiveCandidates[0].institution}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-2 sm:mt-3 pt-2 border-t border-amber-400/30 flex flex-col sm:flex-row items-center justify-between gap-1.5">
                                <div>
                                  <span className="text-[8px] sm:text-[10px] text-amber-200/80 block">Suara</span>
                                  <span className="text-sm sm:text-lg font-black text-amber-300 font-mono">
                                    {rankedActiveCandidates[0].totalVotes.toLocaleString("id-ID")}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedCandidate(rankedActiveCandidates[0])}
                                  className="w-full sm:w-auto px-2.5 py-1 sm:px-4 sm:py-1.5 rounded-lg sm:rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] sm:text-xs font-black transition active:scale-95 shadow-md"
                                >
                                  + Vote
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Balok Mimbar Juara 1 (Emas - Tertinggi) */}
                          <div className="w-full h-24 sm:h-36 rounded-t-2xl sm:rounded-t-3xl bg-gradient-to-t from-amber-950 via-amber-600 to-amber-400 border-t-2 sm:border-t-4 border-x-2 sm:border-x-4 border-amber-300 shadow-2xl flex flex-col items-center justify-center text-amber-950 relative overflow-hidden">
                            <span className="text-3xl sm:text-5xl font-black font-serif drop-shadow-md text-amber-950">1</span>
                            <span className="text-[8px] sm:text-[11px] font-black uppercase tracking-widest text-amber-950">EMAS</span>
                          </div>
                        </div>

                        {/* PODIUM #3: JUARA 3 (Perunggu - Sisi Kanan) */}
                        <div className="flex flex-col items-center">
                          {rankedActiveCandidates[2] ? (
                            <div className="w-full p-2 sm:p-4 rounded-2xl bg-gradient-to-b from-amber-700/20 via-slate-800/40 to-slate-900/60 border border-amber-700/50 shadow-lg flex flex-col justify-between mb-2">
                              <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                                <span className="text-[9px] sm:text-xs font-black px-1.5 sm:px-2.5 py-0.5 rounded-full bg-amber-800 text-amber-100 flex items-center gap-1 shadow-xs">
                                  <span>🥉</span>
                                  <span className="hidden sm:inline">JUARA 3</span>
                                  <span className="sm:hidden">#3</span>
                                </span>
                                <span className="font-mono text-[9px] sm:text-xs font-black text-amber-400">
                                  #{rankedActiveCandidates[2].candidateNumber}
                                </span>
                              </div>

                              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-2.5 text-center sm:text-left">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-slate-800 overflow-hidden shrink-0 border border-amber-700/40 shadow-xs">
                                  <img
                                    src={rankedActiveCandidates[2].photoUrl || "/mascot/ceti_transparent.png"}
                                    alt={rankedActiveCandidates[2].name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-black text-[11px] sm:text-sm text-white truncate leading-tight">
                                    {rankedActiveCandidates[2].name}
                                  </h4>
                                  <p className="text-[9px] sm:text-xs text-slate-300 truncate">
                                    {rankedActiveCandidates[2].institution}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-2 sm:mt-3 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1.5">
                                <div>
                                  <span className="text-[8px] sm:text-[10px] text-slate-400 block">Suara</span>
                                  <span className="text-xs sm:text-base font-black text-amber-500 font-mono">
                                    {rankedActiveCandidates[2].totalVotes.toLocaleString("id-ID")}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedCandidate(rankedActiveCandidates[2])}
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
                  ) : (
                    <div className="py-12 text-center text-slate-400 text-xs">
                      Belum ada peserta terdaftar di tingkat {selectedCategoryObj?.title || ""}.
                    </div>
                  )}

                  {/* Tabel Mini Klasemen */}
                  {rankedActiveCandidates.length > 0 && (
                    <div className="rounded-2xl border border-blue-500/20 overflow-hidden bg-[#050E24] max-h-60 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#0B1C3D] text-slate-300 uppercase text-[10px] font-black sticky top-0">
                          <tr>
                            <th className="px-4 py-2.5 text-center w-12">#</th>
                            <th className="px-4 py-2.5">Nama Peserta</th>
                            <th className="px-4 py-2.5">Sekolah / Kontingen</th>
                            <th className="px-4 py-2.5 text-right">Suara</th>
                            <th className="px-4 py-2.5 text-right w-20">Persen</th>
                            <th className="px-4 py-2.5 text-center w-20">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-blue-500/15">
                          {rankedActiveCandidates.map((c, idx) => {
                            const pct =
                              totalVotesInActiveCategory > 0
                                ? ((c.totalVotes / totalVotesInActiveCategory) * 100).toFixed(1)
                                : "0.0";
                            return (
                              <tr key={c.id} className="hover:bg-blue-950/40">
                                <td className="px-4 py-2 text-center font-bold text-slate-400">
                                  #{idx + 1}
                                </td>
                                <td className="px-4 py-2 font-bold text-white">
                                  {c.name}{" "}
                                  {isAllCategories && (
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      ({c.categoryTitle})
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2 text-slate-300 text-[11px] truncate max-w-[150px]">
                                  {c.institution}
                                </td>
                                <td className="px-4 py-2 text-right font-black text-[#00D9FF] font-mono">
                                  {c.totalVotes.toLocaleString("id-ID")}
                                </td>
                                <td className="px-4 py-2 text-right font-mono text-slate-300">
                                  {pct}%
                                </td>
                                <td className="px-4 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedCandidate(c)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] transition active:scale-95 shadow-sm"
                                  >
                                    + Vote
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              {/* SUB-KONDISI A: HALAMAN PILIH KATEGORI (JIKA BELUM PILIH KATEGORI) */}
              {!activeCategory ? (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold mb-1">
                        <Layers className="h-3.5 w-3.5 text-amber-600" />
                        Langkah: Pilih Divisi / Kategori Perlombaan
                      </div>
                      <h2 className="text-xl font-black text-slate-900 dark:text-white">
                        Kategori Perlombaan di {activeEvent.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Pilih kategori di bawah ini untuk melihat daftar peserta resmi dan memberikan suara voting sah.
                      </p>
                    </div>

                    <span className="text-xs text-slate-500 font-bold shrink-0">
                      Total {activeEvent.categories.length} Kategori Tersedia
                    </span>
                  </div>

                  {activeEvent.categories.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center space-y-2">
                      <div className="text-sm font-bold text-slate-600 dark:text-slate-400">
                        Bilik voting untuk event ini belum memiliki kategori lomba aktif.
                      </div>
                      <p className="text-xs text-slate-400">
                        Panitia pelaksana dapat menambahkan kategori lomba melalui portal Lingkup Kerja Cetas Admin.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {activeEvent.categories.map((cat) => {
                        const totalVotesInCat = cat.candidates.reduce((sum, c) => sum + c.totalVotes, 0);

                        return (
                          <div
                            key={cat.id}
                            className="group rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-5"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <div className={`h-11 w-11 rounded-2xl flex items-center justify-center text-white shadow-md ${activeTheme.bgGradient}`}>
                                  {getCategoryIcon(cat.title)}
                                </div>
                                <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {cat.candidates.length} Peserta
                                </span>
                              </div>

                              <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white group-hover:text-orange-500 transition-colors">
                                  {cat.title}
                                </h3>
                                <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                                  {cat.description || "Kategori perlombaan resmi."}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl">
                                <div>
                                  <span className="text-[10px] text-slate-400 block uppercase font-bold">
                                    Total Suara
                                  </span>
                                  <span className="text-sm font-black text-orange-600 dark:text-orange-400 font-mono">
                                    {totalVotesInCat.toLocaleString("id-ID")}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 block uppercase font-bold">
                                    Biaya / Suara
                                  </span>
                                  <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                                    {formatRupiah(cat.pricePerVote)}
                                  </span>
                                </div>
                              </div>

                              <button
                                onClick={() => handleSelectCategory(cat.id)}
                                className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-md flex items-center justify-center gap-1.5 transition active:scale-98 ${activeTheme.buttonClass}`}
                              >
                                Buka Peserta Kategori Ini
                                <ArrowRight className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* SUB-KONDISI B: HALAMAN DAFTAR PESERTA KATEGORI TERPILIH */
                <div className="space-y-6">
                  {/* Category Header Bar with Back Button */}
                  <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <button
                          onClick={handleBackToCategories}
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-orange-600 dark:text-orange-400 hover:underline mb-2"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          Kembali ke Pilihan Kategori Lomba
                        </button>
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <Users className="h-6 w-6 text-orange-500" />
                          Peserta: {activeCategory.title}
                        </h2>
                        {activeCategory.description && (
                          <p className="text-xs text-slate-500 mt-1">
                            &ldquo;{activeCategory.description}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block font-bold uppercase">
                            Tarif Suara Sah
                          </span>
                          <span className="text-base font-black text-slate-900 dark:text-white">
                            {formatRupiah(activeCategory.pricePerVote)} / Suara
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Notification Vote Status */}
                    {voteStatus && (
                      <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                        {voteStatus}
                      </div>
                    )}

                    {/* Candidate Search */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="relative w-full max-w-sm">
                        <input
                          type="text"
                          placeholder="Cari nomor urut / nama / instansi..."
                          value={candidateSearch}
                          onChange={(e) => setCandidateSearch(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 pl-9 pr-3 py-2 text-xs font-semibold"
                        />
                        <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      </div>
                      <span className="text-xs text-slate-500">
                        {activeCategory.candidates.length} Peserta Terdaftar
                      </span>
                    </div>
                  </div>

                  {/* Candidate Cards Grid */}
                  {activeCategory.candidates.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center text-slate-400 space-y-2">
                      <div className="text-sm font-bold">
                        Belum ada peserta yang didaftarkan pada kategori &ldquo;{activeCategory.title}&rdquo;.
                      </div>
                      <p className="text-xs">
                        Silakan daftarkan peserta melalui Lingkup Kerja Cetas Admin.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {activeCategory.candidates
                        .filter(
                          (c) =>
                            c.name.toLowerCase().includes(candidateSearch.toLowerCase()) ||
                            c.institution.toLowerCase().includes(candidateSearch.toLowerCase()) ||
                            c.candidateNumber.includes(candidateSearch)
                        )
                        .sort((a, b) => b.totalVotes - a.totalVotes)
                        .map((cand, idx) => {
                          const totalVotesInCat = activeCategory.candidates.reduce(
                            (sum, c) => sum + c.totalVotes,
                            0
                          );
                          const percentage =
                            totalVotesInCat > 0
                              ? Math.round((cand.totalVotes / totalVotesInCat) * 100)
                              : 0;

                          const isDefaultPhoto =
                            !cand.photoUrl ||
                            cand.photoUrl.includes("photo-1534528741775") ||
                            cand.photoUrl.includes("cetas_logo");
                          const displayPhoto = isDefaultPhoto
                            ? "/logo/cetas_logo.png"
                            : cand.photoUrl;

                          return (
                            <div
                              key={cand.id}
                              className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
                            >
                              <div>
                                {/* Candidate Photo & Number */}
                                <div className="relative aspect-square w-full overflow-hidden bg-slate-900 flex items-center justify-center">
                                  <img
                                    src={displayPhoto}
                                    alt={cand.name}
                                    className={`w-full h-full transition-transform duration-300 ${
                                      isDefaultPhoto
                                        ? "object-contain p-8 drop-shadow-[0_0_15px_rgba(255,107,0,0.15)]"
                                        : "object-cover hover:scale-105"
                                    }`}
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/20 pointer-events-none" />

                                  {/* Badge Nomor Urut */}
                                  <div className="absolute top-3 left-3 h-10 w-10 rounded-2xl bg-orange-500 text-white font-black text-sm flex items-center justify-center shadow-lg">
                                    #{cand.candidateNumber}
                                  </div>

                                  {/* Ranking Badge */}
                                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-slate-950/70 backdrop-blur-md text-white font-extrabold text-[10px] border border-white/20">
                                    Peringkat #{idx + 1}
                                  </div>

                                  {/* Votes Bar on Image Bottom */}
                                  <div className="absolute bottom-3 left-3 right-3 text-white">
                                    <div className="text-xl font-black font-mono">
                                      {cand.totalVotes.toLocaleString("id-ID")} Suara
                                    </div>
                                    <div className="text-[10px] text-slate-300">
                                      {percentage}% dari total suara kategori
                                    </div>
                                  </div>
                                </div>

                                {/* Info Peserta */}
                                <div className="p-5 space-y-3">
                                  <div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                                      {cand.name}
                                    </h4>
                                    <p className="text-xs text-orange-600 dark:text-orange-400 font-bold mt-0.5">
                                      {cand.institution}
                                    </p>
                                  </div>

                                  {cand.tagline && (
                                    <p className="text-xs text-slate-600 dark:text-slate-400 italic line-clamp-2">
                                      &ldquo;{cand.tagline}&rdquo;
                                    </p>
                                  )}

                                  {/* Progress Bar */}
                                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                    <div
                                      className={`h-full ${activeTheme.bgGradient} rounded-full transition-all duration-500`}
                                      style={{ width: `${percentage}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Button: Vote Sekarang */}
                              <div className="p-5 pt-0">
                                <button
                                  onClick={() => setSelectedCandidate(cand)}
                                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-md flex items-center justify-center gap-1.5 transition active:scale-95 ${activeTheme.buttonClass}`}
                                >
                                  <Heart className="h-4 w-4" />
                                  Vote Sekarang (QRIS DOKU)
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

          {/* ============================================================= */}
          {/* KONTEN TAB 2: BELI TIKET MASUK (CETAS TICKETING)              */}
          {/* ============================================================= */}
          {activeTab === "TICKETS" && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-2">
                <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Ticket className="h-5 w-5 text-orange-500" />
                  Tiket Masuk Resmi — {activeEvent.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Pilih tipe tiket masuk resmi Anda. Seluruh tiket terbit otomatis dengan QR Code E-Badge resmi yang dapat discan oleh petugas gate panitia di lokasi.
                </p>
              </div>

              {activeEvent.tiers.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center text-slate-400 space-y-2">
                  <Ticket className="h-10 w-10 text-slate-300 mx-auto" />
                  <div className="text-sm font-bold text-slate-600 dark:text-slate-400">
                    Tiket online untuk event ini belum dibuka atau menggunakan tiket On-The-Spot / Gratis.
                  </div>
                  <p className="text-xs text-slate-400">
                    Hubungi panitia pelaksana untuk informasi akses gate dan registrasi di tempat.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {activeEvent.tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col justify-between space-y-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                            Akses Resmi
                          </span>
                          <span className="text-xs font-bold text-emerald-600">
                            Sisa {tier.quotaRemaining} Kuota
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg font-black text-slate-900 dark:text-white">
                            {tier.name}
                          </h3>
                          <div className="text-2xl font-black text-orange-600 dark:text-orange-400 font-mono mt-1">
                            {formatRupiah(tier.price)}
                          </div>
                        </div>

                        <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 pt-2">
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            <span>1x E-Ticket Pass Resmi + QR Anti-Palsu</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            <span>Akses Gate Cepat & Scanning Panitia</span>
                          </li>
                        </ul>
                      </div>

                      <button
                        onClick={() => setSelectedTier(tier)}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-md flex items-center justify-center gap-1.5 transition active:scale-95 ${activeTheme.buttonClass}`}
                      >
                        Beli Tiket Ini
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================= */}
          {/* KONTEN TAB 3: PENDAFTARAN PESERTA ONLINE (ONLINE PASS)         */}
          {/* ============================================================= */}
          {activeTab === "REGISTRATION" && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-orange-500" />
                    Pendaftaran Peserta Lomba / Kompetisi
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Registrasi resmi bagi peserta kontingen sekolah, tim, maupun perseorangan.
                  </p>
                </div>

                <span
                  className={`text-xs font-extrabold px-3 py-1.5 rounded-full ${
                    activeEvent.isOpenOnlineRegistration
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {activeEvent.isOpenOnlineRegistration
                    ? "● Pendaftaran Online Buka"
                    : "○ Pendaftaran Ditutup / Manual"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Fasilitas Peserta Terdaftar
                  </h3>
                  <div className="space-y-2">
                    {activeEvent.facilities.map((fac, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                        <span>{fac}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/60 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-extrabold text-orange-700 dark:text-orange-400 uppercase tracking-wider">
                        Kuota Pendaftaran Per Kategori
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        Juara Terpisah Per Kategori
                      </span>
                    </div>
                    <div className="text-xl font-black text-slate-900 dark:text-white">
                      {activeEvent.isOpenOnlineRegistration
                        ? `Total Tersedia ${activeEvent.quotaRemaining} Slot`
                        : "Hubungi Panitia"}
                    </div>

                    {activeEvent.registrationCategories && activeEvent.registrationCategories.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {activeEvent.registrationCategories.map((rc) => (
                          <div
                            key={rc.id}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-200/70 dark:border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-black text-[10px]">
                                {rc.code}
                              </span>
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                {rc.name}
                              </span>
                            </div>
                            <span className="font-black text-emerald-600 dark:text-emerald-400">
                              Sisa {rc.quotaRemaining}/{rc.quotaTotal} Kuota
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Peserta yang mendaftar otomatis tersinkronisasi masuk ke <strong>Cetas Vote</strong> dan <strong>Cetas.Score</strong> mengikuti kategorinya masing-masing, dengan penentuan juara yang terpisah antar kategori.
                    </p>
                  </div>

                  <Link
                    href={`/register-event?eventId=${activeEvent.id}`}
                    className={`w-full py-3 px-4 rounded-xl text-xs font-black text-white shadow-md flex items-center justify-center gap-2 transition active:scale-95 ${activeTheme.buttonClass}`}
                  >
                    <UserPlus className="h-4 w-4" />
                    Buka Formulir Pendaftaran Peserta &rarr;
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* KONTEN TAB 4: DETAIL & FASILITAS ACARA                        */}
          {/* ============================================================= */}
          {activeTab === "DETAILS" && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
              <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  Tentang Acara — {activeEvent.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Diselenggarakan oleh {activeEvent.organizer}
                </p>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Deskripsi Lengkap
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeEvent.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Waktu Acara</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white mt-1">
                    {activeEvent.date}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{activeEvent.time}</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Lokasi Venue</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white mt-1">
                    {activeEvent.location}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">Sistem gate barcode & scanner resmi</div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* KONTEN TAB 5: LEADERBOARD NILAI & JUARA (HASIL JURI RESMI)   */}
          {/* ============================================================= */}
          {activeTab === "LEADERBOARD" && (() => {
            const manualLeaderboard: ManualLeaderboardEntry[] = activeEvent.manualLeaderboard || [];
            const effectiveScoreCat =
              scoreLeaderboardCategoryFilter === "ALL"
                ? (activeEvent.registrationCategories?.[0]?.name || activeEvent.categories[0]?.title || "ALL")
                : scoreLeaderboardCategoryFilter;

            const matchCat = (entryCat: string, targetCat: string) => {
              if (targetCat === "ALL") return true;
              const a = (entryCat || "").toLowerCase().replace(/tingkat\s*/g, "").trim();
              const b = (targetCat || "").toLowerCase().replace(/tingkat\s*/g, "").trim();
              return a === b || a.includes(b) || b.includes(a);
            };

            const filteredScoreLeaderboard = manualLeaderboard
              .filter((r) => r.isPublished !== false)
              .filter((r) => matchCat(r.category || r.level || "", effectiveScoreCat))
              .sort((a, b) => a.rank - b.rank);

            // Kategori unik dari registrasi dan kategori voting
            const availableCategories = Array.from(
              new Set([
                ...(activeEvent.registrationCategories?.map((c) => c.name) || []),
                ...activeEvent.categories.map((c) => c.title),
                ...manualLeaderboard.map((r) => r.category || r.level).filter(Boolean) as string[],
              ])
            );

            return (
              <div className="space-y-6">
                {/* Header Card */}
                <div className="rounded-3xl border border-purple-500/30 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 p-6 sm:p-8 space-y-4 shadow-xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                    HASIL AKHIR PENJURIAN RESMI
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Klasemen Nilai &amp; Juara: {effectiveScoreCat === "ALL" ? "Semua Tingkat" : effectiveScoreCat}
                  </h2>
                  <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                    Tabel rekapitulasi peringkat nilai akhir resmi dan penetapan gelar juara lomba LKBB per tingkatan.
                  </p>

                  {/* Category Filter Pills */}
                  <div className="pt-2 flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-400">Pilih Tingkat:</span>
                    {availableCategories.map((catName) => {
                      const count = manualLeaderboard
                        .filter((r) => r.isPublished !== false)
                        .filter((r) => matchCat(r.category || r.level || "", catName)).length;
                      const isSelected = matchCat(effectiveScoreCat, catName) && effectiveScoreCat !== "ALL";
                      return (
                        <button
                          key={catName}
                          type="button"
                          onClick={() => setScoreLeaderboardCategoryFilter(catName)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20 scale-105 font-black"
                              : "bg-white/10 text-slate-300 hover:bg-white/20"
                          }`}
                        >
                          <span>🏆 {catName}</span>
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
                      type="button"
                      onClick={() => setScoreLeaderboardCategoryFilter("ALL")}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        effectiveScoreCat === "ALL"
                          ? "bg-[#00D9FF] text-slate-950 shadow-md shadow-cyan-400/20 scale-105 font-black"
                          : "bg-white/10 text-slate-300 hover:bg-white/20"
                      }`}
                    >
                      <span>🌐 Semua Tingkat</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          effectiveScoreCat === "ALL"
                            ? "bg-slate-900 text-[#00D9FF]"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {manualLeaderboard.filter((r) => r.isPublished !== false).length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Score Leaderboard Table */}
                <div className="rounded-3xl border border-white/10 bg-white/5 overflow-hidden shadow-xl">
                  {filteredScoreLeaderboard.length === 0 ? (
                    <div className="py-16 text-center px-4 space-y-3">
                      <div className="w-16 h-16 rounded-full bg-white/5 text-amber-400 flex items-center justify-center mx-auto text-2xl">
                        🏆
                      </div>
                      <h4 className="text-base font-black text-white">
                        Klasemen Nilai {effectiveScoreCat !== "ALL" ? effectiveScoreCat : ""} Belum Dirilis
                      </h4>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Dewan juri dan panitia sedang merekapitulasi nilai akhir. Hasil juara resmi akan dipublikasikan di sini segera setelah perlombaan selesai.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {filteredScoreLeaderboard.map((row) => {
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
                                <div className="flex items-center gap-2 flex-wrap">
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
            );
          })()}
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL CHECKOUT VOTE VIA DOKU                                  */}
      {/* ============================================================= */}
      {selectedCandidate && candidateCategory && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 overflow-y-auto p-4 sm:p-6 flex justify-center items-start">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl my-4 sm:my-8 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-orange-600 tracking-wider">
                  Kategori: {candidateCategory.title}
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Vote untuk #{selectedCandidate.candidateNumber} {selectedCandidate.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedCandidate(null)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePayVote} className="overflow-y-auto flex-1 pr-1 space-y-4 my-2">
              {voteStatus && voteStatus.startsWith("Error:") && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {voteStatus}
                </div>
              )}

              {/* Pemilihan Jumlah Suara (Bebas / Custom Vote Tanpa Diskon) */}
              <div className="p-4 rounded-3xl bg-orange-50/60 dark:bg-orange-950/20 border-2 border-orange-500/30 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-black text-slate-900 dark:text-white block">
                      Jumlah Suara yang Ingin Diberikan:
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ketik angka berapa saja (misal 6, 7, dll.) atau pilih tombol cepat.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-orange-700 dark:text-orange-300 bg-orange-100 dark:bg-orange-900/60 px-2.5 py-1 rounded-full border border-orange-300 dark:border-orange-800">
                    {formatRupiah(pricePerVote)} / suara
                  </span>
                </div>

                {/* Input Angka Bebas dengan Stepper (-) dan (+) */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVoteCount((prev) => Math.max(1, prev - 1))}
                    className="h-12 w-12 shrink-0 rounded-2xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 font-black text-xl text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-orange-500 hover:text-white hover:border-orange-500 transition shadow-xs active:scale-95"
                    title="Kurangi 1 suara"
                  >
                    -
                  </button>
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={voteCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setVoteCount(isNaN(val) || val < 1 ? 1 : val);
                      }}
                      className="w-full h-12 rounded-2xl border-2 border-orange-500 bg-white dark:bg-slate-800 px-4 text-center font-mono font-black text-2xl text-orange-600 dark:text-orange-400 outline-none focus:ring-4 focus:ring-orange-500/20 shadow-xs"
                      placeholder="Masukkan jumlah suara"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                      Suara
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVoteCount((prev) => prev + 1)}
                    className="h-12 w-12 shrink-0 rounded-2xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 font-black text-xl text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-orange-500 hover:text-white hover:border-orange-500 transition shadow-xs active:scale-95"
                    title="Tambah 1 suara"
                  >
                    +
                  </button>
                </div>

                {/* Pintasan Angka Cepat (Termasuk 6 & 7) */}
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Pilihan Cepat Suara:
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {[1, 3, 5, 6, 7, 10, 25, 50].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setVoteCount(num)}
                        className={`py-2 rounded-xl text-xs font-black transition text-center ${
                          voteCount === num
                            ? "bg-orange-600 text-white shadow-md shadow-orange-500/20 ring-2 ring-orange-500"
                            : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-orange-400 hover:bg-orange-50/50"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Total Bayar Realtime */}
                <div className="p-3 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs">
                  <div className="text-slate-600 dark:text-slate-400">
                    <span className="font-bold text-slate-900 dark:text-white">{voteCount} Suara</span>
                    <span> × {formatRupiah(pricePerVote)}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Total Bayar</div>
                    <div className="text-base font-black text-orange-600 dark:text-orange-400 font-mono">
                      {formatRupiah(currentPackagePrice)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Data Voter */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Data Voter (Untuk Bukti Settlement Resmi):
                </span>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Nama Lengkap Anda *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nama voter"
                      value={voterName}
                      onChange={(e) => setVoterName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Email Aktif *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="voter@example.com"
                      value={voterEmail}
                      onChange={(e) => setVoterEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Nomor WhatsApp (Opsional)
                    </label>
                    <input
                      type="tel"
                      placeholder="08xxxxxxxxxx"
                      value={voterPhone}
                      onChange={(e) => setVoterPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Total & Action */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0 sticky bottom-0 bg-white dark:bg-slate-900 py-2 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    Total Pembayaran
                  </span>
                  <div className="text-lg font-black text-orange-600 dark:text-orange-400">
                    {formatRupiah(currentPackagePrice)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCandidate(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isLoadingVote}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition"
                  >
                    {isLoadingVote ? "Menyiapkan..." : "Lanjut Pembayaran →"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL CHECKOUT TIKET MASUK                                    */}
      {/* ============================================================= */}
      {selectedTier && activeEvent && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 overflow-y-auto p-4 sm:p-6 flex justify-center items-start">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl my-4 sm:my-8 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-orange-600 tracking-wider">
                  Event: {activeEvent.title}
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Beli Tiket: {selectedTier.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTier(null)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleBuyTicket} className="overflow-y-auto flex-1 pr-1 space-y-4 my-2">
              <div className="p-4 rounded-2xl bg-orange-50/60 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-black text-slate-900 dark:text-white">
                    {selectedTier.name}
                  </div>
                  <div className="text-xs text-orange-600 dark:text-orange-400 font-bold font-mono">
                    {formatRupiah(selectedTier.price)} / tiket
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Qty:</label>
                  <select
                    value={ticketQty}
                    onChange={(e) => setTicketQty(Number(e.target.value))}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} Tiket
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Data Pemesan Tiket (E-Ticket Dikirim ke Sini):
                </span>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Nama Lengkap Pemegang Tiket *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nama lengkap"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Email Penerima Tiket *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="email@example.com"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Nomor WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="08xxxxxxxxxx"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Total & Action */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0 sticky bottom-0 bg-white dark:bg-slate-900 py-2 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    Total Biaya Tiket ({ticketQty} Tiket)
                  </span>
                  <div className="text-lg font-black text-orange-600 dark:text-orange-400 font-mono">
                    {formatRupiah(selectedTier.price * ticketQty)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTier(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isBuyingTicket}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition"
                  >
                    {isBuyingTicket ? "Memproses..." : "Bayar Tiket (QRIS DOKU / E-Wallet) →"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL E-TICKET PASS DENGAN QR CODE (SETELAH BELI TIKET SUKSES) */}
      {/* ============================================================= */}
      {issuedTicket && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 overflow-y-auto p-4 flex justify-center items-center">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 text-center space-y-5 shadow-2xl my-4">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                Tiket Masuk Resmi Berhasil Terbit!
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Tunjukkan QR Code ini kepada panitia / gatekeeper untuk scan masuk.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="bg-white p-3 rounded-xl inline-block shadow-sm">
                <img
                  src={issuedTicket.qrDataUrl}
                  alt="QR Code Tiket"
                  className="w-48 h-48 mx-auto"
                />
              </div>

              <div>
                <span className="font-mono text-xs font-black text-orange-600 block">
                  {issuedTicket.ticketCode}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {issuedTicket.eventName} — {issuedTicket.tierName}
                </span>
                <div className="text-[11px] text-slate-500 mt-1">
                  Atas Nama: <strong>{issuedTicket.holderName}</strong> ({issuedTicket.holderEmail})
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Tiket
              </button>
              <button
                onClick={() => setIssuedTicket(null)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-md"
              >
                Selesai & Tutup ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hosted DOKU Checkout modal */}
      <DokuPaymentModal
        isOpen={Boolean(simulatorData)}
        onClose={() => setSimulatorData(null)}
        orderNumber={simulatorData?.orderNumber || ""}
        grossAmount={simulatorData?.grossAmount || 0}
        customerName={simulatorData?.customerName || ""}
        paymentUrl={(simulatorData as any)?.invoiceUrl}
        qrDataUrl={(simulatorData as any)?.qrDataUrl}
        qrContent={(simulatorData as any)?.qrContent}
        successTitle={
          simulatorData?.orderType === "VOTE"
            ? `${simulatorData?.voteCount || voteCount} Vote Telah Berhasil Ditambahkan!`
            : "Pembayaran Tiket Berhasil! 🎟️"
        }
        successSubtitle={
          simulatorData?.orderType === "VOTE"
            ? `Selamat! ${simulatorData?.voteCount || voteCount} suara untuk #${simulatorData?.candidate?.candidateNumber || ""} ${simulatorData?.candidate?.name || ""} telah terverifikasi resmi oleh DOKU Checkout dan langsung masuk ke leaderboard realtime.`
            : `E-tiket resmi acara telah terbit dan siap digunakan.`
        }
        onSuccess={async (verifiedTickets?: any[]) => {
          if (simulatorData?.orderType === "VOTE") {
            applySuccessfulVote();
          } else if (simulatorData?.orderType === "TICKET") {
            try {
              if (verifiedTickets && verifiedTickets.length > 0) {
                const vTicket = verifiedTickets[0];
                setIssuedTicket({
                  ticketCode: vTicket.ticketCode,
                  eventName: vTicket.eventName || activeEvent?.title || "CETAS Event",
                  tierName: `${vTicket.tierName || selectedTier?.name} (${verifiedTickets.length} Tiket)`,
                  holderName: vTicket.holderName || buyerName,
                  holderEmail: vTicket.holderEmail || buyerEmail,
                  date: activeEvent?.date || "-",
                  location: activeEvent?.location || "-",
                  qrDataUrl: vTicket.qrDataUrl,
                });
              } else if (simulatorData?.orderNumber) {
                const res = await fetch(`/api/orders/${encodeURIComponent(simulatorData.orderNumber)}/status`);
                const data = await res.json();
                if (data.success && data.isPaid && data.tickets && data.tickets.length > 0) {
                  const vTicket = data.tickets[0];
                  setIssuedTicket({
                    ticketCode: vTicket.ticketCode,
                    eventName: vTicket.eventName || activeEvent?.title || "CETAS Event",
                    tierName: `${vTicket.tierName || selectedTier?.name} (${data.tickets.length} Tiket)`,
                    holderName: vTicket.holderName || buyerName,
                    holderEmail: vTicket.holderEmail || buyerEmail,
                    date: activeEvent?.date || "-",
                    location: activeEvent?.location || "-",
                    qrDataUrl: vTicket.qrDataUrl,
                  });
                }
              }
            } catch (ticketErr) {
              console.error("Error setting verified ticket pass:", ticketErr);
            } finally {
              setSelectedTier(null);
              setSimulatorData(null);
            }
          }
        }}
      />

      {/* Floating Live Vote Entry Notification (Notifikasi Vote Masuk dengan Suara) */}
      {liveVoteAlert && (
        <div className="fixed top-20 right-4 sm:right-6 z-[110] max-w-sm sm:max-w-md w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-3xl p-4 shadow-2xl border-2 border-emerald-500 animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <div className="h-11 w-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-black text-lg shadow-md shadow-emerald-500/30 animate-bounce">
                🔔
              </div>
              <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-slate-900 dark:border-white animate-ping" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 dark:text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-500/40">
                  Vote Masuk Realtime
                </span>
                <span className="text-[10px] font-bold text-slate-400">
                  🔊 Suara Notif Aktif
                </span>
              </div>
              <h4 className="text-sm font-black mt-1 leading-snug">
                +{liveVoteAlert.count} Vote Telah Berhasil Ditambahkan!
              </h4>
              <p className="text-xs text-slate-300 dark:text-slate-600 mt-0.5 truncate">
                Untuk #{liveVoteAlert.candidateNumber} {liveVoteAlert.candidateName} • Oleh {liveVoteAlert.voterName}
              </p>
            </div>
            <button
              onClick={() => setLiveVoteAlert(null)}
              className="text-slate-400 hover:text-white dark:hover:text-slate-900 p-1 rounded-lg"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
