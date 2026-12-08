export type PlaqueTierId = "10k" | "50k" | "100k" | "500k" | "1m";

export interface AwardTier {
  id: PlaqueTierId;
  shortLabel: string;
  name: string;
  material: string;
  targetCents: number;
  tagline: string;
  benefits: ReadonlyArray<string>;
  accentClass: string;
  frameClass: string;
  badgeClass: string;
  glowColor: string;
}

export const AWARD_TIERS: ReadonlyArray<AwardTier> = [
  {
    id: "10k",
    shortLabel: "10K",
    name: "Neon Pulse",
    material: "Acrílico Black + Neon",
    targetCents: 1_000_000,
    tagline: "Os primeiros R$ 10 mil faturados na VEXLI.",
    benefits: [
      "Selo Verificado no ranking",
      "Redução de 0,2% na taxa Pix",
      "Suporte prioritário no chat",
      "Certificado digital compartilhável",
    ],
    accentClass: "from-[#FF72B6] via-[#FF2D8D] to-[#9B0D54]",
    frameClass: "border-[#FF2D8D]/45 bg-gradient-to-br from-[#230816] via-[#12070D] to-[#080808]",
    badgeClass: "border-[#FF2D8D]/40 bg-[#FF2D8D]/15 text-[#FF72B6]",
    glowColor: "rgba(255,45,141,0.45)",
  },
  {
    id: "50k",
    shortLabel: "50K",
    name: "Carbon Silver",
    material: "Aço Escovado + Carbono",
    targetCents: 5_000_000,
    tagline: "Escala consistente com R$ 50 mil em vendas.",
    benefits: [
      "Placa física Carbon Silver enviada em casa",
      "Saque Pix prioritário no mesmo dia",
      "Redução de 0,4% na taxa Pix",
      "Acesso antecipado a novos recursos",
    ],
    accentClass: "from-[#F5F7FA] via-[#B8C2CC] to-[#6B7280]",
    frameClass: "border-zinc-300/35 bg-gradient-to-br from-[#23262C] via-[#131518] to-[#090A0C]",
    badgeClass: "border-zinc-300/40 bg-zinc-200/10 text-zinc-200",
    glowColor: "rgba(212,212,216,0.35)",
  },
  {
    id: "100k",
    shortLabel: "100K",
    name: "Solar Gold",
    material: "Metal Dourado + Black Piano",
    targetCents: 10_000_000,
    tagline: "Clube dos 6 dígitos na VEXLI.",
    benefits: [
      "Placa física Gold 100K em estojo rígido",
      "Checkout white-label sem marca d'água",
      "Gerente de conta dedicado",
      "Acesso ao grupo fechado VEXLI Club",
    ],
    accentClass: "from-[#FDE68A] via-[#F59E0B] to-[#92400E]",
    frameClass: "border-amber-400/45 bg-gradient-to-br from-[#261B07] via-[#140F06] to-[#090807]",
    badgeClass: "border-amber-400/40 bg-amber-400/15 text-amber-300",
    glowColor: "rgba(245,158,11,0.4)",
  },
  {
    id: "500k",
    shortLabel: "500K",
    name: "Magenta Diamond",
    material: "Cristal Lapidado + Diamante Rosa",
    targetCents: 50_000_000,
    tagline: "Meio milhão movimentado com alta conversão.",
    benefits: [
      "Placa numerada em cristal Magenta Diamond",
      "Taxa personalizada sob negociação",
      "Saque Pix gratuito ilimitado",
      "Convite VIP para o encontro anual VEXLI",
    ],
    accentClass: "from-[#F9A8D4] via-[#E879F9] to-[#7C3AED]",
    frameClass: "border-fuchsia-400/45 bg-gradient-to-br from-[#230B2E] via-[#14081A] to-[#08070B]",
    badgeClass: "border-fuchsia-400/40 bg-fuchsia-400/15 text-fuchsia-300",
    glowColor: "rgba(232,121,249,0.45)",
  },
  {
    id: "1m",
    shortLabel: "1M",
    name: "Obsidian Crown",
    material: "Obsidiana + Ouro Rosé",
    targetCents: 100_000_000,
    tagline: "Elite milionária da plataforma.",
    benefits: [
      "Troféu físico Obsidian Crown 1M + Kit Executivo",
      "Concierge financeiro 24/7 no WhatsApp",
      "Taxas exclusivas de alto volume",
      "Destaque oficial no Hall da Fama VEXLI",
    ],
    accentClass: "from-[#FFE4E6] via-[#FB7185] to-[#FF2D8D]",
    frameClass: "border-rose-400/55 bg-gradient-to-br from-[#2B0815] via-[#14060C] to-[#060606]",
    badgeClass: "border-rose-400/50 bg-rose-500/20 text-rose-200",
    glowColor: "rgba(255,45,141,0.6)",
  },
];

export interface RankedSeller {
  rank: number;
  nick: string;
  niche: string;
  salesCount: number;
  volumeCents: number;
  plaqueId: PlaqueTierId;
  growthPct: number;
  initials: string;
}

export const TOP_SELLERS: ReadonlyArray<RankedSeller> = [
  {
    rank: 1,
    nick: "@kauan.scale",
    niche: "Infoprodutos & Mentoria",
    salesCount: 6420,
    volumeCents: 148_920_000,
    plaqueId: "1m",
    growthPct: 34,
    initials: "KS",
  },
  {
    rank: 2,
    nick: "@duda.digital",
    niche: "Comunidade & Cursos",
    salesCount: 4890,
    volumeCents: 112_450_000,
    plaqueId: "1m",
    growthPct: 28,
    initials: "DD",
  },
  {
    rank: 3,
    nick: "@r4fael_ads",
    niche: "Tráfego & Templates",
    salesCount: 3715,
    volumeCents: 74_300_000,
    plaqueId: "500k",
    growthPct: 22,
    initials: "RA",
  },
  {
    rank: 4,
    nick: "@thay.ecom",
    niche: "E-commerce & Kits",
    salesCount: 2940,
    volumeCents: 58_800_000,
    plaqueId: "500k",
    growthPct: 19,
    initials: "TE",
  },
  {
    rank: 5,
    nick: "@vitinho_drop",
    niche: "Produtos Físicos",
    salesCount: 2380,
    volumeCents: 34_190_000,
    plaqueId: "100k",
    growthPct: 15,
    initials: "VD",
  },
  {
    rank: 6,
    nick: "@maju.creator",
    niche: "Packs & Presets",
    salesCount: 1960,
    volumeCents: 21_740_000,
    plaqueId: "100k",
    growthPct: 26,
    initials: "MC",
  },
  {
    rank: 7,
    nick: "@luan.funnel",
    niche: "SaaS & Assinaturas",
    salesCount: 1510,
    volumeCents: 14_850_000,
    plaqueId: "100k",
    growthPct: 12,
    initials: "LF",
  },
  {
    rank: 8,
    nick: "@bianca.ux",
    niche: "Design & UI Kits",
    salesCount: 980,
    volumeCents: 8_620_000,
    plaqueId: "50k",
    growthPct: 31,
    initials: "BU",
  },
  {
    rank: 9,
    nick: "@pedrox_dev",
    niche: "Ferramentas & Scripts",
    salesCount: 790,
    volumeCents: 6_490_000,
    plaqueId: "50k",
    growthPct: 17,
    initials: "PD",
  },
  {
    rank: 10,
    nick: "@enzo.traffic",
    niche: "Consultoria Express",
    salesCount: 412,
    volumeCents: 2_890_000,
    plaqueId: "10k",
    growthPct: 41,
    initials: "ET",
  },
];

export function getTierById(id: PlaqueTierId): AwardTier {
  return AWARD_TIERS.find((t) => t.id === id) ?? AWARD_TIERS[0];
}

export interface AwardProgress {
  unlocked: Array<AwardTier>;
  current: AwardTier | null;
  next: AwardTier | null;
  progressPct: number;
  remainingCents: number;
}

export function computeAwardProgress(soldCents: number): AwardProgress {
  const safe = Math.max(0, soldCents);
  const unlocked = AWARD_TIERS.filter((t) => safe >= t.targetCents);
  const current = unlocked.at(-1) ?? null;
  const next = AWARD_TIERS.find((t) => safe < t.targetCents) ?? null;
  if (next === null) {
    return { unlocked, current, next: null, progressPct: 100, remainingCents: 0 };
  }
  const prevTarget = current === null ? 0 : current.targetCents;
  const span = Math.max(1, next.targetCents - prevTarget);
  const pct = Math.min(100, Math.max(0, ((safe - prevTarget) / span) * 100));
  return {
    unlocked,
    current,
    next,
    progressPct: pct,
    remainingCents: Math.max(0, next.targetCents - safe),
  };
}
