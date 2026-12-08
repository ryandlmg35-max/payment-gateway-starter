import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowLeftRight, ArrowRight, Clock, Percent, ShoppingBag, TrendingUp, Trophy, Wallet } from "lucide-react";
import { useMemo } from "react";
import type { ReactElement, ReactNode } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { TiltCard } from "@/components/fx/tilt-card";
import { StatusBadge } from "@/components/app/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { computeAwardProgress } from "@/lib/awards";
import { formatBRL, formatDateTime, formatDay } from "@/lib/format";
import { useMyBalances } from "@/lib/use-ledger";
import { STATUS_LABEL, useTransactions } from "@/lib/use-transactions";
import type { Transaction } from "@/lib/use-transactions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
  head: () => ({
    meta: [
      { title: "Painel — VEXLI" },
      { name: "description", content: "Resumo de vendas e saldos" },
      { property: "og:title", content: "Painel — VEXLI" },
      { property: "og:description", content: "Resumo de vendas e saldos" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Metric({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
}): ReactElement {
  return (
    <TiltCard className="glass glass-lit rounded-2xl">
      <div className="p-5">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em]">{label}</span>
          <span className="text-accent-foreground [transform:translateZ(24px)]">{icon}</span>
        </div>
        <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-foreground [transform:translateZ(18px)]">{value}</p>
        {hint === undefined ? null : <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </TiltCard>
  );
}

function buildSeries(rows: Array<Transaction>): Array<{ day: string; total: number }> {
  const days = new Map<string, number>();
  const now = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.set(d.toISOString().slice(0, 10), 0);
  }
  for (const row of rows) {
    if (row.status !== "paid") {
      continue;
    }
    const key = row.created_at.slice(0, 10);
    const current = days.get(key);
    if (current !== undefined) {
      days.set(key, current + row.amount_cents / 100);
    }
  }
  return Array.from(days, ([day, total]) => ({ day: formatDay(day), total }));
}

function Dashboard(): ReactElement {
  const { data, isLoading, error } = useTransactions();
  const { data: balances, isLoading: loadingBalances } = useMyBalances();
  const rows = useMemo(() => data ?? [], [data]);

  const stats = useMemo(() => {
    const paid = rows.filter((r) => r.status === "paid");
    const pending = rows.filter((r) => r.status === "pending");
    return {
      sold: paid.reduce((sum, r) => sum + r.amount_cents, 0),
      pending: pending.reduce((sum, r) => sum + r.amount_cents, 0),
      sales: paid.length,
      conversion: rows.length === 0 ? 0 : (paid.length / rows.length) * 100,
    };
  }, [rows]);
  const series = useMemo(() => buildSeries(rows), [rows]);
  const awardProgress = useMemo(() => computeAwardProgress(stats.sold), [stats.sold]);

  if (error !== null) {
    return (
      <EmptyState
        icon={<ArrowLeftRight className="size-6" />}
        title="Não foi possível carregar seus dados"
        description="Tente recarregar a página. Se persistir, entre em contato com o suporte."
      />
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" description="Visão geral das suas vendas." />

      {isLoading || loadingBalances ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Metric
            label="Saldo disponível"
            value={formatBRL(balances?.availableCents ?? 0)}
            hint="Derivado do ledger imutável (pronto para saque)"
            icon={<Wallet className="size-4" />}
          />
          <Metric
            label="Saldo pendente"
            value={formatBRL(balances?.pendingCents ?? 0)}
            hint="Aguardando prazo de liberação"
            icon={<Clock className="size-4" />}
          />
          <Metric label="Total vendido" value={formatBRL(stats.sold)} icon={<TrendingUp className="size-4" />} />
          <Metric label="Vendas" value={String(stats.sales)} icon={<ShoppingBag className="size-4" />} />
          <Metric
            label="Taxa de conversão"
            value={`${stats.conversion.toFixed(1)}%`}
            hint="Pagas ÷ cobranças criadas"
            icon={<Percent className="size-4" />}
          />
        </div>
      )}

      <section className="glass glass-lit mt-6 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="btn-neon grid size-11 shrink-0 place-items-center rounded-2xl">
              <Trophy className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {awardProgress.next === null
                  ? "Todas as placas VEXLI conquistadas!"
                  : `Próxima placa: ${awardProgress.next.shortLabel} · ${awardProgress.next.name}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {awardProgress.next === null
                  ? "Você faz parte do topo do Hall da Fama VEXLI."
                  : `Faltam ${formatBRL(awardProgress.remainingCents)} em vendas pagas para desbloquear.`}
              </p>
            </div>
          </div>
          <Link
            to="/conquistas"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-accent/50 px-3.5 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent"
          >
            Ver placas e ranking <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {awardProgress.next === null ? null : (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>{formatBRL(stats.sold)}</span>
              <span className="text-accent-foreground">{awardProgress.progressPct.toFixed(1)}%</span>
              <span>{formatBRL(awardProgress.next.targetCents)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${awardProgress.next.accentClass} transition-all duration-700`}
                style={{ width: `${Math.max(awardProgress.progressPct, stats.sold > 0 ? 2 : 0)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      <section className="glass glass-lit mt-6 rounded-3xl p-6">
        <h2 className="text-base font-semibold text-foreground">Faturamento — últimos 14 dias</h2>
        {rows.length === 0 && !isLoading ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            O gráfico aparece quando houver vendas pagas.
          </p>
        ) : (
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="neonFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF2D8D" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#FF2D8D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" stroke="#858585" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#858585" fontSize={11} tickLine={false} axisLine={false} width={48} />
                <Tooltip
                  contentStyle={{ background: "#111111", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
                  formatter={(value) => [formatBRL(Number(value) * 100), "Faturamento"]}
                />
                <Area type="monotone" dataKey="total" stroke="#FF2D8D" strokeWidth={2} fill="url(#neonFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="glass glass-lit rounded-3xl p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-foreground">Últimas transações</h2>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma transação ainda.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {rows.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-foreground">{r.description ?? "Cobrança"}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-foreground">{formatBRL(r.amount_cents)}</span>
                    <StatusBadge status={r.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass glass-lit rounded-3xl p-6">
          <h2 className="text-base font-semibold text-foreground">Atividade recente</h2>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Sem atividade.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {rows
                .toSorted((a, b) => b.updated_at.localeCompare(a.updated_at))
                .slice(0, 5)
                .map((r) => (
                  <li key={r.id} className="flex gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary neon-glow" />
                    <div>
                      <p className="text-sm text-foreground">
                        {STATUS_LABEL[r.status]} · {formatBRL(r.amount_cents)}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(r.updated_at)}</p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
