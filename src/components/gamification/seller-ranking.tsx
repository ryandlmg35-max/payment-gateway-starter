import { Crown, Flame, Medal, TrendingUp, Trophy } from "lucide-react";
import type { ReactElement } from "react";
import { TiltCard } from "@/components/fx/tilt-card";
import { Badge } from "@/components/ui/badge";
import { getTierById, TOP_SELLERS } from "@/lib/awards";
import type { RankedSeller } from "@/lib/awards";
import { formatBRL } from "@/lib/format";

function PodiumCard({ seller, highlight = false }: { seller: RankedSeller; highlight?: boolean }): ReactElement {
  const tier = getTierById(seller.plaqueId);
  const rankAccent =
    seller.rank === 1
      ? "from-amber-300 via-amber-400 to-amber-600 text-amber-300 border-amber-400/50"
      : seller.rank === 2
        ? "from-zinc-200 via-zinc-300 to-zinc-500 text-zinc-200 border-zinc-300/40"
        : "from-[#FF72B6] via-[#FF2D8D] to-[#9B0D54] text-[#FF72B6] border-[#FF2D8D]/45";

  return (
    <TiltCard
      max={6}
      className={
        highlight
          ? "glass glass-lit neon-glow relative rounded-3xl p-6 md:-translate-y-4"
          : "glass glass-lit relative rounded-3xl p-6"
      }
    >
      <div className="flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${rankAccent}`}
        >
          {seller.rank === 1 ? <Crown className="size-3.5" /> : <Medal className="size-3.5" />}#
          {seller.rank}
        </span>
        <Badge variant="outline" className={tier.badgeClass}>
          Placa {tier.shortLabel}
        </Badge>
      </div>

      <div className="mt-5 flex items-center gap-3.5">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${tier.accentClass} font-mono text-sm font-bold text-white shadow-lg`}
        >
          {seller.initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-foreground">{seller.nick}</p>
          <p className="truncate text-xs text-muted-foreground">{seller.niche}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-secondary/40 p-3.5">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Faturado</p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
            {formatBRL(seller.volumeCents)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Vendas</p>
          <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-emerald-400">
            {seller.salesCount.toLocaleString("pt-BR")}
            <TrendingUp className="size-3" />
          </p>
        </div>
      </div>
    </TiltCard>
  );
}

export function SellerRanking({ compact = false }: { compact?: boolean }): ReactElement {
  const top3 = TOP_SELLERS.slice(0, 3);
  const rest = compact ? TOP_SELLERS.slice(3, 8) : TOP_SELLERS.slice(3);
  // Ordem visual do pódio no desktop: #2, #1 (destaque central), #3
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(
    (item): item is RankedSeller => item !== undefined,
  );

  return (
    <div>
      <div className="grid gap-5 md:grid-cols-3 md:items-end">
        {podiumOrder.map((seller) => (
          <PodiumCard key={seller.nick} seller={seller} highlight={seller.rank === 1} />
        ))}
      </div>

      <div className="glass glass-lit mt-6 overflow-x-auto rounded-3xl">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-4 font-medium">Posição</th>
              <th className="px-5 py-4 font-medium">Vendedor</th>
              <th className="px-5 py-4 font-medium">Placa</th>
              <th className="px-5 py-4 text-right font-medium">Vendas</th>
              <th className="px-5 py-4 text-right font-medium">Volume</th>
              <th className="px-5 py-4 text-right font-medium">30d</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rest.map((seller) => {
              const tier = getTierById(seller.plaqueId);
              return (
                <tr key={seller.nick} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-muted-foreground">
                    #{String(seller.rank).padStart(2, "0")}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary font-mono text-xs font-semibold text-foreground">
                        {seller.initials}
                      </span>
                      <div>
                        <p className="font-medium text-foreground">{seller.nick}</p>
                        <p className="text-xs text-muted-foreground">{seller.niche}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline" className={tier.badgeClass}>
                      <Trophy className="mr-1 size-3" /> {tier.shortLabel} {tier.name}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-muted-foreground">
                    {seller.salesCount.toLocaleString("pt-BR")}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-foreground">
                    {formatBRL(seller.volumeCents)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs text-emerald-400">
                      <Flame className="size-3" /> +{seller.growthPct}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
