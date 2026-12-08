import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Clock,
  Download,
  FileText,
  Link2,
  Package,
  Percent,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { TiltCard } from "@/components/fx/tilt-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  adminProcessWithdrawal,
  adminReleaseTransaction,
  adminSetKycStatus,
  adminSetSellerStatus,
  adminUpdateFees,
  getAdminOverview,
} from "@/lib/admin.functions";
import type { AdminFees } from "@/lib/admin.functions";
import { downloadCsv } from "@/lib/csv";
import { formatBRL, formatDateTime } from "@/lib/format";
import { PRODUCT_KIND_LABEL, PRODUCT_STATUS_LABEL } from "@/lib/use-products";
import { STATUS_LABEL } from "@/lib/use-transactions";
import { WITHDRAWAL_STATUS_LABEL } from "@/lib/use-withdrawals";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Administração — VEXLI" },
      { name: "description", content: "Painel administrativo da plataforma VEXLI." },
    ],
  }),
});

const SELLER_STATUS_LABEL = {
  pending: "Pendente",
  approved: "Aprovado",
  suspended: "Suspenso",
} as const;

const adminTxMetaSchema = z.object({
  fee_cents: z.number().int().optional(),
  net_cents: z.number().int().optional(),
  released_at: z.string().optional(),
});

function AdminPage(): ReactElement {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => getAdminOverview(),
  });

  const [feesForm, setFeesForm] = useState<AdminFees | null>(null);
  const [savingFees, setSavingFees] = useState(false);
  const [reportDays, setReportDays] = useState<"all" | "7" | "30" | "90">("30");

  useEffect(() => {
    if (data !== undefined && data.authorized) {
      setFeesForm(data.fees);
    }
  }, [data]);

  const report = useMemo(() => {
    if (data === undefined || !data.authorized) {
      return { rows: [], grossCents: 0, feeCents: 0, netCents: 0, approvalRate: 0 };
    }
    const since = reportDays === "all" ? null : Date.now() - Number(reportDays) * 86_400_000;
    const rows = data.recentTransactions.filter(
      (tx) => since === null || new Date(tx.created_at).getTime() >= since,
    );
    let grossCents = 0;
    let feeCents = 0;
    let paidCount = 0;
    for (const tx of rows) {
      if (tx.status === "paid") {
        paidCount += 1;
        grossCents += tx.amount_cents;
        const parsed = adminTxMetaSchema.safeParse(tx.metadata);
        feeCents += parsed.success ? (parsed.data.fee_cents ?? 0) : 0;
      }
    }
    const approvalRate = rows.length === 0 ? 0 : (paidCount / rows.length) * 100;
    return { rows, grossCents, feeCents, netCents: grossCents - feeCents, approvalRate };
  }, [data, reportDays]);

  async function refresh(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
  }

  async function handleSellerStatus(sellerId: string, status: "approved" | "suspended"): Promise<void> {
    const res = await adminSetSellerStatus({ data: { sellerId, status } });
    if (!res.ok) {
      toast.error(res.message ?? "Erro ao atualizar vendedor.");
      return;
    }
    toast.success(status === "approved" ? "Vendedor aprovado" : "Vendedor suspenso");
    await refresh();
  }

  async function handleVerifyKyc(sellerId: string): Promise<void> {
    const res = await adminSetKycStatus({ data: { sellerId, kycStatus: "verified" } });
    if (!res.ok) {
      toast.error(res.message ?? "Erro ao verificar KYC.");
      return;
    }
    toast.success("KYC marcado como verificado");
    await refresh();
  }

  async function handleRelease(transactionId: string): Promise<void> {
    const res = await adminReleaseTransaction({ data: { transactionId } });
    if (!res.ok) {
      toast.error(res.message ?? "Erro ao liberar saldo.");
      return;
    }
    toast.success("Saldo liberado para saque (pendente → disponível)");
    await refresh();
  }

  function handleExportReport(): void {
    downloadCsv(
      `vexli-relatorio-admin-${reportDays}d.csv`,
      ["ID", "Data", "Vendedor", "Descrição", "Bruto (R$)", "Taxa (R$)", "Status"],
      report.rows.map((tx) => {
        const parsed = adminTxMetaSchema.safeParse(tx.metadata);
        const fee = parsed.success ? (parsed.data.fee_cents ?? 0) : 0;
        return [
          tx.id,
          formatDateTime(tx.created_at),
          tx.user_id,
          tx.description ?? "Cobrança",
          (tx.amount_cents / 100).toFixed(2),
          (fee / 100).toFixed(2),
          STATUS_LABEL[tx.status],
        ];
      }),
    );
  }

  async function handleWithdrawal(withdrawalId: string, status: "processing" | "paid" | "rejected"): Promise<void> {
    const res = await adminProcessWithdrawal({ data: { withdrawalId, status } });
    if (!res.ok) {
      toast.error(res.message ?? "Erro ao atualizar saque.");
      return;
    }
    toast.success(`Saque marcado como ${WITHDRAWAL_STATUS_LABEL[status]}`);
    await refresh();
  }

  async function handleSaveFees(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (feesForm === null) {
      return;
    }
    setSavingFees(true);
    const res = await adminUpdateFees({ data: feesForm });
    setSavingFees(false);
    if (!res.ok) {
      toast.error(res.message ?? "Erro ao salvar taxas.");
      return;
    }
    toast.success("Taxas atualizadas e registradas em auditoria");
    await refresh();
  }

  if (isLoading) {
    return (
      <div>
        <PageHeader title="Painel Administrativo" description="Carregando visão geral da plataforma…" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error !== null) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title="Erro ao carregar painel administrativo"
        description="Recarregue a página e tente novamente."
      />
    );
  }

  if (data === undefined || !data.authorized) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title="Acesso restrito a administradores"
        description="Sua conta não possui o papel de administrador (user_roles.role = 'admin')."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Painel Administrativo"
        description="Gestão de vendedores, saques, taxas da plataforma, eventos suspeitos e auditoria."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Volume pago</span>
              <TrendingUp className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold neon-text">
              {formatBRL(data.metrics.paidVolumeCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.metrics.paidTransactionsCount} vendas aprovadas
            </p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Saques pendentes</span>
              <Banknote className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">
              {data.metrics.pendingWithdrawalsCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Aguardando processamento</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Vendedores</span>
              <Users className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">{data.metrics.sellersCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Perfis ativos/cadastrados</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Catálogo</span>
              <Link2 className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">{data.metrics.productsCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.metrics.linksCount} links · {formatBRL(data.metrics.pendingVolumeCents)} pendente
            </p>
          </div>
        </TiltCard>
      </div>

      <Tabs defaultValue="sellers" className="mt-8">
        <TabsList className="glass flex flex-wrap border border-border bg-card/80">
          <TabsTrigger value="sellers" className="gap-1.5">
            <Users className="size-3.5" /> Vendedores
          </TabsTrigger>
          <TabsTrigger value="withdrawals" className="gap-1.5">
            <Banknote className="size-3.5" /> Saques
          </TabsTrigger>
          <TabsTrigger value="transactions" className="gap-1.5">
            <ArrowLeftRight className="size-3.5" /> Transações
          </TabsTrigger>
          <TabsTrigger value="products" className="gap-1.5">
            <Package className="size-3.5" /> Produtos
          </TabsTrigger>
          <TabsTrigger value="fees" className="gap-1.5">
            <Percent className="size-3.5" /> Taxas
          </TabsTrigger>
          <TabsTrigger value="reports" className="gap-1.5">
            <BarChart3 className="size-3.5" /> Relatórios
          </TabsTrigger>
          <TabsTrigger value="suspicious" className="gap-1.5">
            <AlertTriangle className="size-3.5" /> Suspeitos
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5">
            <FileText className="size-3.5" /> Auditoria
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sellers" className="mt-4">
          <div className="glass glass-lit overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Vendedor</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                  <th className="px-5 py-4 font-medium">KYC</th>
                  <th className="px-5 py-4 font-medium">Cadastro</th>
                  <th className="px-5 py-4 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.sellers.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3">
                      <p className="font-medium text-foreground">{s.display_name ?? "Sem nome"}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{s.id.slice(0, 12)}</p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant="outline">{SELLER_STATUS_LABEL[s.seller_status]}</Badge>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{s.kyc_status}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(s.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex gap-2">
                        {s.seller_status === "approved" ? null : (
                          <button
                            type="button"
                            onClick={() => {
                              void handleSellerStatus(s.id, "approved");
                            }}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20"
                          >
                            Aprovar
                          </button>
                        )}
                        {s.kyc_status === "verified" ? null : (
                          <button
                            type="button"
                            onClick={() => {
                              void handleVerifyKyc(s.id);
                            }}
                            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs text-sky-300 hover:bg-sky-500/20"
                          >
                            Verificar KYC
                          </button>
                        )}
                        {s.seller_status === "suspended" ? null : (
                          <button
                            type="button"
                            onClick={() => {
                              void handleSellerStatus(s.id, "suspended");
                            }}
                            className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1 text-xs text-red-300 hover:bg-red-500/20"
                          >
                            Suspender
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="withdrawals" className="mt-4">
          <div className="glass glass-lit overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">ID</th>
                  <th className="px-5 py-4 font-medium">Data</th>
                  <th className="px-5 py-4 text-right font-medium">Valor</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                  <th className="px-5 py-4 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.withdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{w.id.slice(0, 8)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(w.created_at)}</td>
                    <td className="px-5 py-3 text-right font-mono text-foreground">{formatBRL(w.amount_cents)}</td>
                    <td className="px-5 py-3">
                      <Badge variant="outline">{WITHDRAWAL_STATUS_LABEL[w.status]}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {w.status === "paid" || w.status === "rejected" ? (
                        <span className="text-xs text-muted-foreground">Finalizado</span>
                      ) : (
                        <div className="inline-flex gap-1.5">
                          {w.status === "requested" ? (
                            <button
                              type="button"
                              onClick={() => {
                                void handleWithdrawal(w.id, "processing");
                              }}
                              className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs text-sky-300"
                            >
                              Processando
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              void handleWithdrawal(w.id, "paid");
                            }}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300"
                          >
                            Marcar pago
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleWithdrawal(w.id, "rejected");
                            }}
                            className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs text-red-300"
                          >
                            Recusar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="mt-4">
          <div className="glass glass-lit overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">ID</th>
                  <th className="px-5 py-4 font-medium">Data</th>
                  <th className="px-5 py-4 font-medium">Descrição</th>
                  <th className="px-5 py-4 font-medium">Método</th>
                  <th className="px-5 py-4 text-right font-medium">Valor</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                  <th className="px-5 py-4 text-right font-medium">Liberação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.recentTransactions.map((tx) => {
                  const parsed = adminTxMetaSchema.safeParse(tx.metadata);
                  const released = parsed.success && parsed.data.released_at !== undefined;
                  return (
                    <tr key={tx.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{tx.id.slice(0, 8)}</td>
                      <td className="px-5 py-3 text-muted-foreground">{formatDateTime(tx.created_at)}</td>
                      <td className="px-5 py-3 text-foreground">{tx.description ?? "Cobrança"}</td>
                      <td className="px-5 py-3 text-xs uppercase text-muted-foreground">{tx.payment_method ?? "—"}</td>
                      <td className="px-5 py-3 text-right font-mono text-foreground">{formatBRL(tx.amount_cents)}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        {tx.status === "paid" ? (
                          released ? (
                            <span className="text-xs text-emerald-400">Liberado</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                void handleRelease(tx.id);
                              }}
                              className="rounded-lg border border-primary/40 bg-accent/50 px-2.5 py-1 text-xs text-accent-foreground hover:bg-accent"
                            >
                              Liberar saldo
                            </button>
                          )
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="products" className="mt-4">
          <div className="glass glass-lit overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Produto</th>
                  <th className="px-5 py-4 font-medium">Tipo</th>
                  <th className="px-5 py-4 text-right font-medium">Preço</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.recentProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-medium text-foreground">{p.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{PRODUCT_KIND_LABEL[p.kind]}</td>
                    <td className="px-5 py-3 text-right font-mono text-foreground">{formatBRL(p.price_cents)}</td>
                    <td className="px-5 py-3">
                      <Badge variant="outline">{PRODUCT_STATUS_LABEL[p.status]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="fees" className="mt-4">
          {feesForm === null ? null : (
            <form
              onSubmit={(e) => {
                void handleSaveFees(e);
              }}
              className="glass glass-lit max-w-2xl space-y-5 rounded-3xl p-6"
            >
              <div>
                <h2 className="text-base font-semibold text-foreground">Taxas e prazos da plataforma</h2>
                <p className="text-xs text-muted-foreground">
                  Alterações são registradas automaticamente nos logs de auditoria.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fee-pix-pct">Taxa Pix (%)</Label>
                  <Input
                    id="fee-pix-pct"
                    type="number"
                    step="0.01"
                    min={0}
                    max={50}
                    value={feesForm.pix_percent}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, pix_percent: Number(e.target.value) });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fee-pix-fix">Taxa fixa Pix (centavos)</Label>
                  <Input
                    id="fee-pix-fix"
                    type="number"
                    min={0}
                    value={feesForm.pix_fixed_cents}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, pix_fixed_cents: Math.round(Number(e.target.value)) });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fee-card-pct">Taxa Cartão (%)</Label>
                  <Input
                    id="fee-card-pct"
                    type="number"
                    step="0.01"
                    min={0}
                    max={50}
                    value={feesForm.card_percent}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, card_percent: Number(e.target.value) });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fee-card-fix">Taxa fixa Cartão (centavos)</Label>
                  <Input
                    id="fee-card-fix"
                    type="number"
                    min={0}
                    value={feesForm.card_fixed_cents}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, card_fixed_cents: Math.round(Number(e.target.value)) });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fee-rel-pix">Prazo liberação Pix (dias)</Label>
                  <Input
                    id="fee-rel-pix"
                    type="number"
                    min={0}
                    max={90}
                    value={feesForm.release_days_pix}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, release_days_pix: Math.round(Number(e.target.value)) });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fee-wd">Taxa de saque (centavos)</Label>
                  <Input
                    id="fee-wd"
                    type="number"
                    min={0}
                    value={feesForm.withdrawal_fee_cents}
                    onChange={(e) => {
                      setFeesForm({ ...feesForm, withdrawal_fee_cents: Math.round(Number(e.target.value)) });
                    }}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingFees}
                className="btn-neon rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                {savingFees ? "Salvando…" : "Salvar taxas"}
              </button>
            </form>
          )}
        </TabsContent>

        <TabsContent value="reports" className="mt-4">
          <div className="glass glass-lit rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Relatório financeiro por período</h2>
                <p className="text-xs text-muted-foreground">Consolidado das transações registradas na plataforma.</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Período do relatório"
                  value={reportDays}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "all" || val === "7" || val === "30" || val === "90") {
                      setReportDays(val);
                    }
                  }}
                  className="rounded-xl border border-input bg-card px-3 py-2 text-xs text-foreground"
                >
                  <option value="7">Últimos 7 dias</option>
                  <option value="30">Últimos 30 dias</option>
                  <option value="90">Últimos 90 dias</option>
                  <option value="all">Todo o período</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="btn-neon inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  <Download className="size-3.5" /> Exportar CSV
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                <p className="text-xs text-muted-foreground">Volume bruto pago</p>
                <p className="mt-1 font-mono text-xl font-semibold text-foreground">{formatBRL(report.grossCents)}</p>
              </div>
              <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                <p className="text-xs text-muted-foreground">Receita de taxas</p>
                <p className="mt-1 font-mono text-xl font-semibold neon-text">{formatBRL(report.feeCents)}</p>
              </div>
              <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                <p className="text-xs text-muted-foreground">Líquido vendedores</p>
                <p className="mt-1 font-mono text-xl font-semibold text-emerald-400">{formatBRL(report.netCents)}</p>
              </div>
              <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                <p className="text-xs text-muted-foreground">Taxa de aprovação</p>
                <p className="mt-1 font-mono text-xl font-semibold text-foreground">
                  {report.approvalRate.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="suspicious" className="mt-4">
          {data.suspiciousEvents.length === 0 ? (
            <EmptyState
              icon={<Clock className="size-6" />}
              title="Nenhum evento suspeito registrado"
              description="Alertas de risco e anomalias operacionais aparecerão aqui."
            />
          ) : (
            <div className="glass glass-lit overflow-x-auto rounded-3xl">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-4 font-medium">Data</th>
                    <th className="px-5 py-4 font-medium">Tipo</th>
                    <th className="px-5 py-4 font-medium">Severidade</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.suspiciousEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3 text-muted-foreground">{formatDateTime(ev.created_at)}</td>
                      <td className="px-5 py-3 text-foreground">{ev.kind}</td>
                      <td className="px-5 py-3">
                        <Badge variant="outline">{ev.severity}</Badge>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">
                        {ev.resolved_at === null ? "Em aberto" : "Resolvido"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          {data.auditLogs.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-6" />}
              title="Nenhum registro de auditoria ainda"
              description="Todas as ações administrativas e financeiras ficam gravadas de forma imutável aqui."
            />
          ) : (
            <div className="glass glass-lit overflow-x-auto rounded-3xl">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-4 font-medium">Data</th>
                    <th className="px-5 py-4 font-medium">Ação</th>
                    <th className="px-5 py-4 font-medium">Alvo</th>
                    <th className="px-5 py-4 font-medium">Ator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3 text-muted-foreground">{formatDateTime(log.created_at)}</td>
                      <td className="px-5 py-3 font-mono text-xs text-accent-foreground">{log.action}</td>
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                        {log.target_type ?? "—"} {log.target_id === null ? "" : `· ${log.target_id.slice(0, 8)}`}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                        {log.actor_id === null ? "sistema" : log.actor_id.slice(0, 8)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
