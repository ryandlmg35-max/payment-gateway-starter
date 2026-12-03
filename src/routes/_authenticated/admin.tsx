import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Clock, Link2, Package, ShieldAlert, TrendingUp, Users } from "lucide-react";
import type { ReactElement } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { TiltCard } from "@/components/fx/tilt-card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAdminOverview } from "@/lib/admin.functions";
import { formatBRL, formatDateTime } from "@/lib/format";
import { PRODUCT_KIND_LABEL, PRODUCT_STATUS_LABEL } from "@/lib/use-products";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Administração — Pixora" },
      { name: "description", content: "Painel administrativo da plataforma Pixora." },
    ],
  }),
});

function AdminPage(): ReactElement {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => getAdminOverview(),
  });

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
        description="Monitoramento global de vendedores, produtos e transações."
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
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Pendente</span>
              <Clock className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">
              {formatBRL(data.metrics.pendingVolumeCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Aguardando confirmação PSP</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Vendedores</span>
              <Users className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">{data.metrics.sellersCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Contas cadastradas</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Catálogo</span>
              <Link2 className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">{data.metrics.productsCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">{data.metrics.linksCount} links ativos/criados</p>
          </div>
        </TiltCard>
      </div>

      <Tabs defaultValue="transactions" className="mt-8">
        <TabsList className="glass border border-border bg-card/80">
          <TabsTrigger value="transactions" className="gap-1.5">
            <ArrowLeftRight className="size-3.5" /> Transações
          </TabsTrigger>
          <TabsTrigger value="sellers" className="gap-1.5">
            <Users className="size-3.5" /> Vendedores
          </TabsTrigger>
          <TabsTrigger value="products" className="gap-1.5">
            <Package className="size-3.5" /> Produtos
          </TabsTrigger>
        </TabsList>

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
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{tx.id.slice(0, 8)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(tx.created_at)}</td>
                    <td className="px-5 py-3 text-foreground">{tx.description ?? "Cobrança"}</td>
                    <td className="px-5 py-3 uppercase text-xs text-muted-foreground">{tx.payment_method ?? "—"}</td>
                    <td className="px-5 py-3 text-right font-mono text-foreground">{formatBRL(tx.amount_cents)}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="sellers" className="mt-4">
          <div className="glass glass-lit overflow-x-auto rounded-3xl">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Nome</th>
                  <th className="px-5 py-4 font-medium">ID</th>
                  <th className="px-5 py-4 font-medium">Cadastro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.sellers.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-medium text-foreground">{s.display_name ?? "Sem nome"}</td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{s.id}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDateTime(s.created_at)}</td>
                  </tr>
                ))}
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
      </Tabs>
    </div>
  );
}
