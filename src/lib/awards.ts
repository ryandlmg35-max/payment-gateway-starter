export type PlaqueTierId = "10k" | "50k" | "100k" | "500k" | "1m" | "5m";

export interface AwardTier {
  id: PlaqueTierId;
  shortLabel: string;
  name: string;
  imageUrl: string;
  tierTag: string;
  material: string;
  targetCents: number;
  tagline: string;
  headlineReward: string;
  headlineSub: string;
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
    imageUrl: "/plaques/10k.webp",
    tierTag: "PRIMEIRO MARCO",
    material: "Acrílico Black + LED Neon",
    targetCents: 1_000_000,
    tagline: "Os primeiros R$ 10 mil faturados na VEXLI.",
    headlineReward: "Placa 10K LED + Box VEXLI Black",
    headlineSub: "Placa iluminada + moletom exclusivo",
    benefits: [
      "Saque Pix D+0 sem trava mínima",
      "Redução de 0,3% na taxa Pix",
      "Selo verificado e suporte VIP",
    ],
    accentClass: "from-[#FF72B6] via-[#FF2D8D] to-[#9B0D54]",
    frameClass: "border-[#FF2D8D]/55 bg-gradient-to-br from-[#2A081A] via-[#13070E] to-[#070707]",
    badgeClass: "border-[#FF2D8D]/45 bg-[#FF2D8D]/15 text-[#FF72B6]",
    glowColor: "rgba(255,45,141,0.5)",
  },
  {
    id: "50k",
    shortLabel: "50K",
    name: "Carbon Silver",
    imageUrl: "/plaques/50k.webp",
    tierTag: "ESCALA PRO",
    material: "Fibra de Carbono + Aço Escovado",
    targetCents: 5_000_000,
    tagline: "Escala consistente com R$ 50 mil em vendas.",
    headlineReward: "Placa 50K Carbon + AirPods Max",
    headlineSub: "Placa numerada + AirPods Max lacrado",
    benefits: [
      "Saque Pix 24/7 com taxa zero",
      "Redução de 0,5% nas taxas",
      "Grupo fechado de escala e conversão",
    ],
    accentClass: "from-[#FFFFFF] via-[#CBD5E1] to-[#64748B]",
    frameClass: "border-zinc-200/45 bg-gradient-to-br from-[#272B33] via-[#14161B] to-[#08090B]",
    badgeClass: "border-zinc-200/45 bg-zinc-200/12 text-zinc-100",
    glowColor: "rgba(226,232,240,0.4)",
  },
  {
    id: "100k",
    shortLabel: "100K",
    name: "Solar Gold",
    imageUrl: "/plaques/100k.webp",
    tierTag: "CLUBE 6 DÍGITOS",
    material: "Metal Banho Ouro 18k + Black Piano",
    targetCents: 10_000_000,
    tagline: "Bem-vindo ao clube dos 6 dígitos.",
    headlineReward: "Placa Gold + iPhone 16 Pro Max",
    headlineSub: "Maleta rígida + iPhone 16 Pro Max 256GB",
    benefits: [
      "Checkout white-label com domínio próprio",
      "0,25% de cashback sobre volume futuro",
      "Gerente de conta dedicado no WhatsApp",
    ],
    accentClass: "from-[#FEF08A] via-[#F59E0B] to-[#B45309]",
    frameClass: "border-amber-400/55 bg-gradient-to-br from-[#2E1F05] via-[#171005] to-[#080705]",
    badgeClass: "border-amber-400/50 bg-amber-400/15 text-amber-300",
    glowColor: "rgba(245,158,11,0.5)",
  },
  {
    id: "500k",
    shortLabel: "500K",
    name: "Magenta Diamond",
    imageUrl: "/plaques/500k.webp",
    tierTag: "HIGH TICKET",
    material: "Cristal Lapidado + Diamante Rosa",
    targetCents: 50_000_000,
    tagline: "Meio milhão movimentado com alta conversão.",
    headlineReward: "Placa Diamond + MacBook Pro M4 Max",
    headlineSub: "Cristal numerado + MacBook Pro + Mastermind VIP",
    benefits: [
      "Viagem com tudo pago ao Mastermind VEXLI",
      "Taxa sob negociação direta + saque ilimitado",
      "Prioridade máxima em infraestrutura e webhooks",
    ],
    accentClass: "from-[#FBCFE8] via-[#E879F9] to-[#7C3AED]",
    frameClass: "border-fuchsia-400/55 bg-gradient-to-br from-[#2A0B38] via-[#15081D] to-[#07060B]",
    badgeClass: "border-fuchsia-400/50 bg-fuchsia-400/15 text-fuchsia-200",
    glowColor: "rgba(232,121,249,0.55)",
  },
  {
    id: "1m",
    shortLabel: "1M",
    name: "Obsidian Crown",
    imageUrl: "/plaques/1m.webp",
    tierTag: "MILIONÁRIO VEXLI",
    material: "Obsidiana Maciça + Ouro Rosé",
    targetCents: 100_000_000,
    tagline: "R$ 1 milhão na conta — elite da plataforma.",
    headlineReward: "Troféu 1M + Rolex Datejust ou Viagem Europa",
    headlineSub: "Obsidiana + Ouro Rosé + prêmio de luxo à escolha",
    benefits: [
      "Rolex Datejust 41 ou viagem de luxo 7 dias",
      "Concierge financeiro 24/7 + liquidação dedicada",
      "Destaque permanente no Hall da Fama VEXLI",
    ],
    accentClass: "from-[#FFE4E6] via-[#FB7185] to-[#FF2D8D]",
    frameClass: "border-rose-400/65 bg-gradient-to-br from-[#350818] via-[#18050D] to-[#050505]",
    badgeClass: "border-rose-400/55 bg-rose-500/20 text-rose-200",
    glowColor: "rgba(255,45,141,0.68)",
  },
  {
    id: "5m",
    shortLabel: "5M",
    name: "Titanium Apex",
    imageUrl: "/plaques/5m.webp",
    tierTag: "LENDÁRIO · TOP 0.1%",
    material: "Titânio Aeroespacial + Ouro 24k",
    targetCents: 500_000_000,
    tagline: "R$ 5 milhões faturados — o topo absoluto.",
    headlineReward: "Troféu 5M + Viagem Dubai 1ª Classe ou R$ 100K",
    headlineSub: "Titânio + Ouro 24k + hotel 5★ e supercarro ou bônus",
    benefits: [
      "Menor taxa sob contrato exclusivo + split próprio",
      "Squad técnica dedicada à conversão do seu checkout",
      "Assento no Conselho de Founders VEXLI",
    ],
    accentClass: "from-[#67E8F9] via-[#FF2D8D] to-[#FDE047]",
    frameClass: "border-cyan-300/60 bg-gradient-to-br from-[#0A1F2B] via-[#1C0818] to-[#050507]",
    badgeClass: "border-cyan-300/50 bg-cyan-400/15 text-cyan-200",
    glowColor: "rgba(103,232,249,0.55)",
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
    salesCount: 18_420,
    volumeCents: 548_920_000,
    plaqueId: "5m",
    growthPct: 44,
    initials: "KS",
  },
  {
    rank: 2,
    nick: "@duda.digital",
    niche: "Comunidade & Cursos",
    salesCount: 9890,
    volumeCents: 212_450_000,
    plaqueId: "1m",
    growthPct: 38,
    initials: "DD",
  },
  {
    rank: 3,
    nick: "@r4fael_ads",
    niche: "Tráfego & Templates",
    salesCount: 6715,
    volumeCents: 134_300_000,
    plaqueId: "1m",
    growthPct: 29,
    initials: "RA",
  },
  {
    rank: 4,
    nick: "@thay.ecom",
    niche: "E-commerce & Kits",
    salesCount: 3940,
    volumeCents: 78_800_000,
    plaqueId: "500k",
    growthPct: 24,
    initials: "TE",
  },
  {
    rank: 5,
    nick: "@vitinho_drop",
    niche: "Produtos Físicos",
    salesCount: 2880,
    volumeCents: 54_190_000,
    plaqueId: "500k",
    growthPct: 19,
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
    growthPct: 15,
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
  const tier = AWARD_TIERS.find((t) => t.id === id) ?? AWARD_TIERS[0];
  if (tier === undefined) {
    throw new Error("No award tiers defined");
  }
  return tier;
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
