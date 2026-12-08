import { CheckCircle2, Lock, Sparkles } from "lucide-react";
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

  return (
    <TiltCard max={8} className="glass glass-lit flex h-full flex-col rounded-3xl p-5">
      {/* Placa física 3D */}
      <div
        className={`plaque-shine relative overflow-hidden rounded-2xl border p-5 ${tier.frameClass}`}
        style={{ boxShadow: `0 22px 44px -24px ${tier.glowColor}, inset 0 1px 0 rgba(255,255,255,0.16)` }}
      >
        <div className="flex items-center justify-between">
          <img src="/vexli-mark.png" alt="" aria-hidden="true" className="size-7 object-contain" />
          <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/60">
            VEXLI AWARD
          </span>
        </div>

        <div className="my-5 text-center [transform:translateZ(26px)]">
          <p
            className={`bg-gradient-to-br ${tier.accentClass} bg-clip-text font-mono text-4xl font-bold tracking-tight text-transparent sm:text-5xl`}
          >
            {tier.shortLabel}
          </p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-white/90">
            {tier.name}
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-white/55">
          <span>{tier.material}</span>
          <span className="font-mono">{formatBRL(tier.targetCents)}</span>
        </div>
      </div>

      {/* Status + benefícios */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <Badge variant="outline" className={tier.badgeClass}>
          Meta {formatBRL(tier.targetCents)}
        </Badge>
        {showProgress ? (
          unlocked ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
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
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${tier.accentClass} transition-all duration-500`}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}

      <p className="mt-3 text-xs text-muted-foreground">{tier.tagline}</p>

      <ul className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-foreground/90">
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
