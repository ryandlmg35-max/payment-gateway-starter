import { CheckCircle2, Crown, Flame, Gift, Lock, Sparkles } from "lucide-react";
import type { ReactElement } from "react";
import { TiltCard } from "@/components/fx/tilt-card";
import { Badge } from "@/components/ui/badge";
import type { AwardTier } from "@/lib/awards";
import { formatBRL } from "@/lib/format";

export function AwardPlaqueCard({
  tier,
  soldCents,
  showProgress = false,
}: {
  tier: AwardTier;
  soldCents?: number;
  showProgress?: boolean;
}): ReactElement {
  const unlocked = soldCents !== undefined && soldCents >= tier.targetCents;
  const pct =
    soldCents === undefined ? 0 : Math.min(100, Math.max(0, (soldCents / tier.targetCents) * 100));
  const isElite = tier.id === "1m" || tier.id === "5m";

  return (
    <TiltCard
      max={8}
      className={
        isElite
          ? "glass glass-lit neon-glow flex h-full flex-col rounded-3xl p-5"
          : "glass glass-lit flex h-full flex-col rounded-3xl p-5"
      }
    >
      {/* Placa física 3D */}
      <div
        className={`plaque-shine relative overflow-hidden rounded-2xl border p-5 ${tier.frameClass}`}
        style={{ boxShadow: `0 24px 50px -22px ${tier.glowColor}, inset 0 1px 0 rgba(255,255,255,0.22)` }}
      >
        <div className="flex items-center justify-between gap-2">
          <img src="/vexli-mark.png" alt="" aria-hidden="true" className="size-7 object-contain" />
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-white/85">
            {isElite ? <Crown className="size-3 text-amber-300" /> : <Flame className="size-3 text-primary" />}
            {tier.tierTag}
          </span>
        </div>

        <div className="my-5 text-center [transform:translateZ(28px)]">
          <p
            className={`bg-gradient-to-br ${tier.accentClass} bg-clip-text font-mono text-5xl font-extrabold tracking-tight text-transparent sm:text-6xl`}
          >
            {tier.shortLabel}
          </p>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.26em] text-white">
            {tier.name}
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-white/12 pt-3 text-[10px] text-white/60">
          <span className="truncate">{tier.material}</span>
          <span className="shrink-0 font-mono text-white/80">{formatBRL(tier.targetCents)}</span>
        </div>
      </div>

      {/* Prêmio Principal em Destaque */}
      <div className="mt-4 rounded-2xl border border-primary/35 bg-gradient-to-r from-primary/15 via-accent/40 to-transparent p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="btn-neon mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl">
            <Gift className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-foreground">
              Prêmio ao bater a meta
            </p>
            <p className="mt-0.5 text-sm font-bold leading-snug text-foreground">
              {tier.headlineReward}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{tier.headlineSub}</p>
          </div>
        </div>
      </div>

      {/* Status + barra de progresso */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <Badge variant="outline" className={tier.badgeClass}>
          Meta {formatBRL(tier.targetCents)}
        </Badge>
        {showProgress ? (
          unlocked ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="size-3.5" /> Conquistada
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
              <Lock className="size-3" /> {pct.toFixed(0)}%
            </span>
          )
        ) : null}
      </div>

      {showProgress ? (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${tier.accentClass} transition-all duration-500`}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}

      <p className="mt-3 text-xs text-muted-foreground">{tier.tagline}</p>

      <ul className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-foreground/95">
        {tier.benefits.map((benefit) => (
          <li key={benefit} className="flex items-start gap-2">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>
    </TiltCard>
  );
}
