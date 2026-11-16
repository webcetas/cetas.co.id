export type EventWorldThemeId =
  | "DEMAK_KINGDOM"      // Kerajaan Demak Bintoro: Cakra Surya Kencana, Dominan Merah Keraton & Emas
  | "ROYAL_EMPIRE"       // Kesultanan Agung / Kerajaan Demak
  | "NAUTICAL_ARMADA"    // Armada Laut Samudra Kuno
  | "CYBER_ARENA"        // Neon Sci-Fi, HUD Radar Berputar, Scanline
  | "MILITARY_PASKIBRA"  // Komando Paskibra, Garuda, Radar Taktis, Drum Marching
  | "FESTIVAL_SUNSET";   // Konser Musik, Sunset Glow, Equalizer

export interface EventWorldTheme {
  id: EventWorldThemeId;
  name: string;
  tagline: string;
  categoryTag: string;
  // Opening Entrance Screen
  openingSubtitle: string;
  openingProgressLabel: string; // e.g. "👑 MENGHIMPUN PRAJURIT KERAJAAN"
  openingButtonLabel: string;   // e.g. "⚔️ KETUK LAYAR UNTUK MEMASUKI BALAIRUNG AGUNG →"
  openingIcon: string;
  // Visual Styles
  bgGradient: string;           // e.g. "from-[#160205] via-[#2E050D] to-[#120104]"
  ambientGlow: string;          // e.g. "rgba(220, 38, 38, 0.6)"
  goldTitleGradient: string;    // CSS background clip text
  cardBg: string;               // Container card style
  borderGlow: string;
  badgePill: string;
  centerpieceType: "DEMAK_SURYA_CAKRA" | "HELM_COMPASS" | "CYBER_RADAR" | "ROYAL_CREST" | "TACTICAL_RADAR" | "SUNSET_DISC";
  decorSilhouette?: "DEMAK_KERATON" | "SHIP" | "CITY" | "CASTLE" | "STADIUM";
  defaultBgmUrl: string;
  defaultBgmTitle: string;
}

export const EVENT_WORLD_THEMES: Record<EventWorldThemeId, EventWorldTheme> = {
  DEMAK_KINGDOM: {
    id: "DEMAK_KINGDOM",
    name: "Kerajaan Demak Bintoro (Royal Crimson Demak)",
    tagline: "Keagungan Nuansa Merah Keraton Demak & Emas Murni",
    categoryTag: "PORTAL RESMI",
    openingSubtitle: "KOMPETISI BERGENGSI & PRESTASI TERTINGGI",
    openingProgressLabel: "👑 MEMPERSIAPKAN ARENA KEJUARAAN",
    openingButtonLabel: "⚔️ KETUK LAYAR UNTUK LANGSUNG MASUK →",
    openingIcon: "👑",
    bgGradient: "from-[#140104] via-[#2A050D] to-[#100103]",
    ambientGlow: "rgba(220, 38, 38, 0.6)",
    goldTitleGradient: "from-[#FFF9D2] via-[#FDCB6E] to-[#B71540]",
    cardBg: "bg-[#20040A]/95 backdrop-blur-xl border-amber-500/40",
    borderGlow: "border-amber-400/50 shadow-[0_0_35px_rgba(220,38,38,0.35)]",
    badgePill: "bg-[#B71540]/30 text-[#FFF9D2] border border-amber-400/50",
    centerpieceType: "DEMAK_SURYA_CAKRA",
    decorSilhouette: "DEMAK_KERATON",
    defaultBgmUrl: "/audio/baravos-heroic-anthem.mp3",
    defaultBgmTitle: "Heroic Triumph (Mars Kasultanan Demak)",
  },
  ROYAL_EMPIRE: {
    id: "ROYAL_EMPIRE",
    name: "Kerajaan Demak Bintoro (Royal Crimson Demak)",
    tagline: "Keagungan Nuansa Merah Keraton Demak & Emas Murni",
    categoryTag: "PORTAL RESMI",
    openingSubtitle: "KOMPETISI BERGENGSI & PRESTASI TERTINGGI",
    openingProgressLabel: "👑 MEMPERSIAPKAN ARENA KEJUARAAN",
    openingButtonLabel: "⚔️ KETUK LAYAR UNTUK LANGSUNG MASUK →",
    openingIcon: "👑",
    bgGradient: "from-[#140104] via-[#2A050D] to-[#100103]",
    ambientGlow: "rgba(220, 38, 38, 0.6)",
    goldTitleGradient: "from-[#FFF9D2] via-[#FDCB6E] to-[#B71540]",
    cardBg: "bg-[#20040A]/95 backdrop-blur-xl border-amber-500/40",
    borderGlow: "border-amber-400/50 shadow-[0_0_35px_rgba(220,38,38,0.35)]",
    badgePill: "bg-[#B71540]/30 text-[#FFF9D2] border border-amber-400/50",
    centerpieceType: "DEMAK_SURYA_CAKRA",
    decorSilhouette: "DEMAK_KERATON",
    defaultBgmUrl: "/audio/baravos-heroic-anthem.mp3",
    defaultBgmTitle: "Heroic Triumph (Mars Kasultanan Demak)",
  },
  CYBER_ARENA: {
    id: "CYBER_ARENA",
    name: "Cyberpunk Neon Arena (Futuristik)",
    tagline: "Turnamen digital berteknologi tinggi, radar HUD berputar & efek partikel neon",
    categoryTag: "CYBER ARENA",
    openingSubtitle: "HIGH-TECH ELECTRONIC TOURNAMENT",
    openingProgressLabel: "⚡ INISIALISASI PROTOKOL",
    openingButtonLabel: "🌐 KETUK LAYAR UNTUK MASUK ARENA →",
    openingIcon: "💠",
    bgGradient: "from-[#040817] via-[#091536] to-[#030A1F]",
    ambientGlow: "rgba(0, 217, 255, 0.5)",
    goldTitleGradient: "from-[#B9F5FF] via-[#00D9FF] to-[#0077FF]",
    cardBg: "bg-[#08173E]/90 backdrop-blur-xl border-[#00D9FF]/30",
    borderGlow: "border-[#00D9FF]/50 shadow-[0_0_30px_rgba(0,217,255,0.3)]",
    badgePill: "bg-[#00D9FF]/20 text-[#00D9FF] border border-[#00D9FF]/40",
    centerpieceType: "CYBER_RADAR",
    decorSilhouette: "CITY",
    defaultBgmUrl: "https://assets.mixkit.co/music/preview/mixkit-techno-game-beat-316.mp3",
    defaultBgmTitle: "Cyber Arena Anthem",
  },
  MILITARY_PASKIBRA: {
    id: "MILITARY_PASKIBRA",
    name: "Komando Taktis Paskibra (Elite Corps)",
    tagline: "Disiplin militer paskibra tingkat nasional, kompas medan tempur & baret kehormatan",
    categoryTag: "KORPS KOMANDO",
    openingSubtitle: "ARENA JUANG PASKIBRA NUSANTARA",
    openingProgressLabel: "🎖️ SIAP GERAK PASUKAN",
    openingButtonLabel: "🦅 KETUK LAYAR UNTUK MASUK LAPANGAN →",
    openingIcon: "🎖️",
    bgGradient: "from-[#07140E] via-[#0F281E] to-[#05110B]",
    ambientGlow: "rgba(16, 185, 129, 0.5)",
    goldTitleGradient: "from-[#D1FAE5] via-[#10B981] to-[#047857]",
    cardBg: "bg-[#0C241A]/90 backdrop-blur-xl border-[#10B981]/30",
    borderGlow: "border-[#10B981]/40 shadow-[0_0_30px_rgba(16,185,129,0.3)]",
    badgePill: "bg-[#10B981]/20 text-[#D1FAE5] border border-[#10B981]/40",
    centerpieceType: "TACTICAL_RADAR",
    decorSilhouette: "STADIUM",
    defaultBgmUrl: "https://assets.mixkit.co/music/preview/mixkit-game-level-music-689.mp3",
    defaultBgmTitle: "Marching Band Corps Anthem",
  },
  FESTIVAL_SUNSET: {
    id: "FESTIVAL_SUNSET",
    name: "Festival Sunset (SoundFest)",
    tagline: "Festival konser senja, panggung megah, cahaya jingga & gemerlap panggung",
    categoryTag: "FESTIVAL SOUND",
    openingSubtitle: "PANGGUNG KREASI & PRESTASI TERAKHIR",
    openingProgressLabel: "🎵 TUNING INSTRUMEN",
    openingButtonLabel: "🎸 KETUK LAYAR UNTUK MULAI FESTIVAL →",
    openingIcon: "🎪",
    bgGradient: "from-[#1F071A] via-[#33112E] to-[#140311]",
    ambientGlow: "rgba(244, 63, 94, 0.5)",
    goldTitleGradient: "from-[#FED7AA] via-[#FB923C] to-[#E11D48]",
    cardBg: "bg-[#2A0C25]/90 backdrop-blur-xl border-[#FB923C]/30",
    borderGlow: "border-[#FB923C]/40 shadow-[0_0_30px_rgba(251,146,60,0.3)]",
    badgePill: "bg-[#FB923C]/20 text-[#FED7AA] border border-[#FB923C]/40",
    centerpieceType: "SUNSET_DISC",
    decorSilhouette: "STADIUM",
    defaultBgmUrl: "https://assets.mixkit.co/music/preview/mixkit-game-level-music-689.mp3",
    defaultBgmTitle: "Sunset Sound Stage",
  },
  NAUTICAL_ARMADA: {
    id: "NAUTICAL_ARMADA",
    name: "Nusantara Maritim (Samudra Kencana)",
    tagline: "Penjelajah bahari nusantara, kompas kencana & laut dalam",
    categoryTag: "SAMUDRA NUSANTARA",
    openingSubtitle: "KOMPETISI BERGENGSI & PRESTASI TERTINGGI",
    openingProgressLabel: "⚓ MENYIAPKAN KAPAL KENCANA",
    openingButtonLabel: "🧭 KETUK LAYAR UNTUK MEMULAI PELAYARAN →",
    openingIcon: "🧭",
    bgGradient: "from-[#02131D] via-[#062131] to-[#031826]",
    ambientGlow: "rgba(212, 175, 55, 0.4)",
    goldTitleGradient: "from-[#FFF2A3] via-[#E2B755] to-[#A87B24]",
    cardBg: "bg-[#062131]/90 backdrop-blur-xl border-[#E2B755]/30",
    borderGlow: "border-[#E2B755]/40 shadow-[0_0_25px_rgba(226,183,85,0.2)]",
    badgePill: "bg-[#E2B755]/20 text-[#FFF2A3] border border-[#E2B755]/40",
    centerpieceType: "HELM_COMPASS",
    decorSilhouette: "SHIP",
    defaultBgmUrl: "https://assets.mixkit.co/music/preview/mixkit-game-level-music-689.mp3",
    defaultBgmTitle: "Symphony Samudra Nusantara",
  },
};

export function getEventWorldTheme(id?: string): EventWorldTheme {
  if (id && id in EVENT_WORLD_THEMES) {
    return EVENT_WORLD_THEMES[id as EventWorldThemeId];
  }
  // Default to Kerajaan Demak Bintoro (Royal Crimson Demak)
  return EVENT_WORLD_THEMES.DEMAK_KINGDOM;
}
