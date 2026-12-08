import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight, Download } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { z } from "zod";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv } from "@/lib/csv";
import { formatBRL, formatDateTime } from "@/lib/format";
import { STATUS_LABEL, useTransactions } from "@/lib/use-transactions";
import type { Transaction, TransactionStatus } from "@/lib/use-transactions";

export const Route = createFileRoute("/_authenticated/transacoes")({
  component: Transactions,
  head: () => ({
    meta: [
      { title: "Transações — VEXLI" },
      { name: "description", content: "Histórico completo de transações" },
      { property: "og:title", content: "Transações — VEXLI" },
      { property: "og:description", content: "Histórico completo de transações" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Period = "all" | "7" | "30" | "90";
const PERIODS: Array<{ value: Period; label: string }> = [
  { value: "all", label: "Todo o período" },
  { value: "7", label: "7 dias" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
];
const STATUSES = Object.keys(STATUS_LABEL).filter(
  (k): k is TransactionStatus => k in STATUS_LABEL,
);

const txMetaSchema = z.object({
  fee_cents: z.number().int().optional(),
  net_cents: z.number().int().optional(),
});

interface ExtractedAmounts {
  feeCents: number | null;
  netCents: number | null;
}

function extractAmounts(row: Transaction): ExtractedAmounts {
  const parsed = txMetaSchema.safeParse(row.metadata);
  if (!parsed.success) {
    return { feeCents: null, netCents: null };
  }
  const feeCents = parsed.data.fee_cents ?? null;
  const netCents =
    parsed.data.net_cents ?? (feeCents === null ? null : row.amount_cents - feeCents);
  return { feeCents, netCents };
}

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function Transactions(): ReactElement {
  const { data, isLoading, error } = useTransactions();
  const [period, setPeriod] = useState<Period>("all");
  const [status, setStatus] = useState<"all" | TransactionStatus>("all");

  const rows = useMemo(() => {
    const all = data ?? [];
    const since = period === "all" ? null : Date.now() - Number(period) * 86_400_000;
    return all.filter(
      (r) =>
        (status === "all" || r.status === status) &&
        (since === null || new Date(r.created_at).getTime() >= since),
    );
  }, [data, period, status]);

  function handleExport(): void {
    downloadCsv(
      `vexli-transacoes-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ID", "Data", "Descrição", "Método", "Bruto (R$)", "Taxa (R$)", "Líquido (R$)", "Status"],
      rows.map((r) => {
        const { feeCents, netCents } = extractAmounts(r);
        return [
          r.id,
          formatDateTime(r.created_at),
          r.description ?? "Cobrança",
          r.payment_method ?? "",
          (r.amount_cents / 100).toFixed(2),
          feeCents === null ? "" : (feeCents / 100).toFixed(2),
          netCents === null ? "" : (netCents / 100).toFixed(2),
          STATUS_LABEL[r.status],
        ];
      }),
    );
  }

  if (error !== null) {
    return (
      <EmptyState
        icon={<ArrowLeftRight className="size-6" />}
        title="Não foi possível carregar as transações"
        description="Tente recarregar a página."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Transações"
        description="Histórico completo com status, valor bruto, taxas e valor líquido."
        action={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Período"
              className={selectClass}
              value={period}
              onChange={(e) => {
                setPeriod(PERIODS.find((p) => p.value === e.target.value)?.value ?? "all");
              }}
            >
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Status"
              className={selectClass}
              value={status}
              onChange={(e) => {
                setStatus(STATUSES.find((s) => s === e.target.value) ?? "all");
              }}
            >
              <option value="all">Todos os status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            {rows.length > 0 ? (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-accent-foreground"
              >
                <Download className="size-3.5" /> Exportar CSV
              </button>
            ) : null}
          </div>
        }
      />

      {isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="size-6" />}
          title="Nenhuma transação encontrada"
          description="Quando você receber pagamentos, eles aparecem aqui com todos os detalhes."
        />
      ) : (
        <div className="glass glass-lit overflow-x-auto rounded-3xl">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-4 font-medium">ID</th>
                <th className="px-5 py-4 font-medium">Data</th>
                <th className="px-5 py-4 font-medium">Descrição</th>
                <th className="px-5 py-4 font-medium">Método</th>
                <th className="px-5 py-4 text-right font-medium">Bruto</th>
                <th className="px-5 py-4 text-right font-medium">Taxa</th>
                <th className="px-5 py-4 text-right font-medium">Líquido</th>
                <th className="px-5 py-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const { feeCents, netCents } = extractAmounts(r);
                return (
                  <tr key={r.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{r.id.slice(0, 8)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(r.created_at)}</td>
                    <td className="px-5 py-3 text-foreground">{r.description ?? "Cobrança"}</td>
                    <td className="px-5 py-3 text-xs uppercase text-muted-foreground">{r.payment_method ?? "—"}</td>
                    <td className="px-5 py-3 text-right font-mono text-foreground">{formatBRL(r.amount_cents)}</td>
                    <td className="px-5 py-3 text-right font-mono text-muted-foreground">
                      {feeCents === null ? "—" : formatBRL(feeCents)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-medium text-emerald-400">
                      {netCents === null ? "—" : formatBRL(netCents)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={r.status} />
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
