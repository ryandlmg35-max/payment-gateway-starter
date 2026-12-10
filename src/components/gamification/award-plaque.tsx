import { Check } from "lucide-react";
import type { ReactElement } from "react";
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
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B0B0D] transition-colors duration-300 hover:border-primary/40">
      {/* Foto real de estúdio da placa física */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#080808]">
        <img
          src={tier.imageUrl}
          alt={`Placa VEXLI ${tier.shortLabel} ${tier.name}`}
          loading="lazy"
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0B0B0D] to-transparent" />
      </div>

      {/* Informações limpas e minimalistas */}
      <div className="flex flex-1 flex-col px-6 pb-6 pt-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs tracking-wider text-muted-foreground">
            {formatBRL(tier.targetCents)}
          </span>
          {showProgress ? (
            unlocked ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-400">
                <Check className="size-3.5" /> Conquistada
              </span>
            ) : (
              <span className="font-mono text-[11px] text-muted-foreground">{pct.toFixed(0)}%</span>
            )
          ) : (
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {tier.name}
            </span>
          )}
        </div>

        <h3 className="mt-2 text-base font-semibold leading-snug text-foreground">
          {tier.headlineReward}
        </h3>

        {showProgress ? (
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${tier.accentClass} transition-all duration-500`}
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : null}

        <ul className="mt-4 space-y-2 border-t border-white/[0.06] pt-4 text-xs text-muted-foreground">
          {tier.benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/80" />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
