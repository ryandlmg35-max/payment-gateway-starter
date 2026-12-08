import { createFileRoute } from "@tanstack/react-router";
import { Award, Crown, Sparkles, Trophy } from "lucide-react";
import { useMemo } from "react";
import type { ReactElement } from "react";
import { PageHeader } from "@/components/app/page-header";
import { AwardPlaqueCard } from "@/components/gamification/award-plaque";
import { SellerRanking } from "@/components/gamification/seller-ranking";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AWARD_TIERS, computeAwardProgress } from "@/lib/awards";
import { formatBRL } from "@/lib/format";
import { useTransactions } from "@/lib/use-transactions";

export const Route = createFileRoute("/_authenticated/conquistas")({
  component: ConquistasPage,
  head: () => ({
    meta: [
      { title: "Placas & Ranking — VEXLI" },
      { name: "description", content: "Acompanhe seu progresso nas placas VEXLI, benefícios e ranking de vendedores." },
      { property: "og:title", content: "Placas & Ranking — VEXLI" },
      { property: "og:description", content: "Acompanhe seu progresso nas placas VEXLI, benefícios e ranking de vendedores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ConquistasPage(): ReactElement {
  const { data, isLoading } = useTransactions();

  const soldCents = useMemo(() => {
    return (data ?? [])
      .filter((r) => r.status === "paid")
      .reduce((sum, r) => sum + r.amount_cents, 0);
  }, [data]);

  const progress = useMemo(() => computeAwardProgress(soldCents), [soldCents]);

  return (
    <div>
      <PageHeader
        title="Placas & Ranking"
        description="Bata suas metas de vendas reais para desbloquear placas físicas VEXLI, taxas reduzidas e benefícios VIP."
      />

      {isLoading ? (
        <Skeleton className="h-44 rounded-3xl" />
      ) : (
        <section className="glass glass-lit neon-glow relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="btn-neon grid size-14 shrink-0 place-items-center rounded-2xl">
                <Trophy className="size-7" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Seu faturamento acumulado
                  </p>
                  <Badge variant="outline" className="border-primary/40 bg-accent/50 text-accent-foreground">
                    {progress.unlocked.length} / {AWARD_TIERS.length} placas
                  </Badge>
                </div>
                <p className="mt-1 font-mono text-3xl font-bold text-foreground">
                  {formatBRL(soldCents)}
                </p>
              </div>
            </div>

            {progress.next === null ? (
              <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-right">
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-200">
                  <Crown className="size-4" /> Nível Máximo Alcançado
                </p>
                <p className="text-xs text-rose-200/80">Todas as placas VEXLI desbloqueadas!</p>
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-secondary/50 px-4 py-3 sm:text-right">
                <p className="text-xs text-muted-foreground">Próxima placa</p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {progress.next.shortLabel} · {progress.next.name}
                </p>
                <p className="mt-0.5 font-mono text-xs text-accent-foreground">
                  Faltam {formatBRL(progress.remainingCents)}
                </p>
              </div>
            )}
          </div>

          {progress.next === null ? null : (
            <div className="relative mt-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Sparkles className="size-3.5 text-primary" />
                  Progresso até {progress.next.shortLabel} {progress.next.name}
                </span>
                <span className="font-mono font-semibold text-accent-foreground">
                  {progress.progressPct.toFixed(1)}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${progress.next.accentClass} shadow-[0_0_20px_var(--neon)] transition-all duration-700`}
                  style={{ width: `${Math.max(progress.progressPct, soldCents > 0 ? 3 : 0)}%` }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      <Tabs defaultValue="placas" className="mt-8">
        <TabsList className="glass border border-border bg-card/80">
          <TabsTrigger value="placas" className="gap-1.5">
            <Award className="size-3.5" /> Placas & Benefícios
          </TabsTrigger>
          <TabsTrigger value="ranking" className="gap-1.5">
            <Crown className="size-3.5" /> Ranking Top 10
          </TabsTrigger>
        </TabsList>

        <TabsContent value="placas" className="mt-6">
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {AWARD_TIERS.map((tier) => (
              <AwardPlaqueCard key={tier.id} tier={tier} soldCents={soldCents} showProgress />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="ranking" className="mt-6">
          <SellerRanking />
        </TabsContent>
      </Tabs>
    </div>
  );
}
