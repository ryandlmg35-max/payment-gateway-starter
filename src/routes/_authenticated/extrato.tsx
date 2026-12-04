import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Clock, ReceiptText, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { TiltCard } from "@/components/fx/tilt-card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBRL, formatDateTime } from "@/lib/format";
import { ACCOUNT_KIND_LABEL, useLedgerEntries, useMyBalances } from "@/lib/use-ledger";

export const Route = createFileRoute("/_authenticated/extrato")({
  component: ExtratoPage,
  head: () => ({
    meta: [
      { title: "Extrato — VEXLI" },
      { name: "description", content: "Movimentações imutáveis do seu saldo." },
      { property: "og:title", content: "Extrato — VEXLI" },
      { property: "og:description", content: "Movimentações imutáveis do seu saldo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function ExtratoPage(): ReactElement {
  const balancesQuery = useMyBalances();
  const entriesQuery = useLedgerEntries();
  const [accountFilter, setAccountFilter] = useState<"all" | "seller_available" | "seller_pending">("all");

  const entries = useMemo(() => {
    const all = entriesQuery.data ?? [];
    if (accountFilter === "all") {
      return all;
    }
    return all.filter((e) => e.account?.kind === accountFilter);
  }, [entriesQuery.data, accountFilter]);

  if (entriesQuery.error !== null) {
    return (
      <EmptyState
        icon={<ReceiptText className="size-6" />}
        title="Não foi possível carregar o extrato"
        description="Recarregue a página e tente novamente."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Extrato"
        description="Histórico completo de lançamentos imutáveis que compõem o seu saldo."
        action={
          <select
            aria-label="Filtrar por conta"
            className={selectClass}
            value={accountFilter}
            onChange={(e) => {
              const val = e.target.value;
              setAccountFilter(val === "seller_available" || val === "seller_pending" ? val : "all");
            }}
          >
            <option value="all">Todas as contas</option>
            <option value="seller_available">Saldo disponível</option>
            <option value="seller_pending">Saldo pendente</option>
          </select>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Saldo disponível</span>
              <Wallet className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold neon-text">
              {balancesQuery.isLoading ? "…" : formatBRL(balancesQuery.data?.availableCents ?? 0)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Liberado para saque via Pix</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Saldo pendente</span>
              <Clock className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">
              {balancesQuery.isLoading ? "…" : formatBRL(balancesQuery.data?.pendingCents ?? 0)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Aguardando liquidação do provedor</p>
          </div>
        </TiltCard>
      </div>

      {entriesQuery.isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-6" />}
          title="Nenhum lançamento ainda"
          description="Cada venda confirmada, liberação de saldo, estorno ou saque gera lançamentos imutáveis aqui."
        />
      ) : (
        <div className="glass glass-lit overflow-x-auto rounded-3xl">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-4 font-medium">Data</th>
                <th className="px-5 py-4 font-medium">Conta</th>
                <th className="px-5 py-4 font-medium">Transação</th>
                <th className="px-5 py-4 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((entry) => {
                const isCredit = entry.amount_cents > 0;
                const kindLabel =
                  entry.account === null ? "Conta" : ACCOUNT_KIND_LABEL[entry.account.kind];
                return (
                  <tr key={entry.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(entry.created_at)}</td>
                    <td className="px-5 py-3">
                      <Badge variant="outline" className="border-border bg-secondary/60 text-xs">
                        {kindLabel}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                      {entry.transaction_id.slice(0, 12)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-medium">
                      <span
                        className={
                          isCredit
                            ? "inline-flex items-center gap-1 text-emerald-400"
                            : "inline-flex items-center gap-1 text-red-400"
                        }
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="size-3.5" />
                        ) : (
                          <ArrowUpRight className="size-3.5" />
                        )}
                        {isCredit ? "+" : ""}
                        {formatBRL(entry.amount_cents)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
