import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Banknote, Clock, KeyRound, Plus, ShieldCheck, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { TiltCard } from "@/components/fx/tilt-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBRL, formatDateTime } from "@/lib/format";
import { parseBRLToCents } from "@/lib/money";
import { useMyBalances, usePlatformFees } from "@/lib/use-ledger";
import {
  PIX_KEY_TYPE_LABEL,
  useCreatePayoutKey,
  usePayoutKeys,
  useWithdrawals,
  WITHDRAWAL_STATUS_LABEL,
} from "@/lib/use-withdrawals";
import type { PixKeyType, WithdrawalStatus } from "@/lib/use-withdrawals";
import { requestPixWithdrawal } from "@/lib/withdrawals.functions";

export const Route = createFileRoute("/_authenticated/saques")({
  component: SaquesPage,
  head: () => ({
    meta: [
      { title: "Saques — VEXLI" },
      { name: "description", content: "Cadastre sua chave Pix e solicite saques do saldo disponível." },
      { property: "og:title", content: "Saques — VEXLI" },
      { property: "og:description", content: "Cadastre sua chave Pix e solicite saques do saldo disponível." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const STATUS_STYLE: Record<WithdrawalStatus, string> = {
  requested: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  processing: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  paid: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  rejected: "border-red-500/40 bg-red-500/10 text-red-300",
};

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function SaquesPage(): ReactElement {
  const queryClient = useQueryClient();
  const balancesQuery = useMyBalances();
  const feesQuery = usePlatformFees();
  const keysQuery = usePayoutKeys();
  const withdrawalsQuery = useWithdrawals();
  const createKey = useCreatePayoutKey();

  const keys = keysQuery.data ?? [];
  const withdrawals = withdrawalsQuery.data ?? [];
  const availableCents = balancesQuery.data?.availableCents ?? 0;
  const withdrawalFeeCents = feesQuery.data?.withdrawal_fee_cents ?? 0;

  const [selectedKeyId, setSelectedKeyId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [newKeyType, setNewKeyType] = useState<PixKeyType>("cpf");
  const [newKeyValue, setNewKeyValue] = useState("");

  useEffect(() => {
    if (selectedKeyId === "" && keys[0] !== undefined) {
      setSelectedKeyId(keys[0].id);
    }
  }, [keys, selectedKeyId]);

  const parsedAmountCents = parseBRLToCents(amountInput);
  const netCents = parsedAmountCents === null ? 0 : Math.max(0, parsedAmountCents - withdrawalFeeCents);

  function handleOpenConfirm(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (selectedKeyId === "") {
      toast.error("Cadastre e selecione uma chave Pix primeiro.");
      return;
    }
    if (parsedAmountCents === null) {
      toast.error("Informe um valor válido para saque.");
      return;
    }
    if (parsedAmountCents > availableCents) {
      toast.error("O valor informado excede o seu saldo disponível.");
      return;
    }
    if (parsedAmountCents <= withdrawalFeeCents) {
      toast.error("O valor do saque deve ser maior que a taxa.");
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmWithdrawal(): Promise<void> {
    if (parsedAmountCents === null || selectedKeyId === "") {
      return;
    }
    setSubmitting(true);
    const res = await requestPixWithdrawal({
      data: {
        payoutKeyId: selectedKeyId,
        amountCents: parsedAmountCents,
      },
    });
    setSubmitting(false);
    setConfirmOpen(false);

    if (!res.ok) {
      toast.error(res.message);
      return;
    }

    setAmountInput("");
    toast.success("Saque solicitado com sucesso");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-balances"] }),
      queryClient.invalidateQueries({ queryKey: ["withdrawals"] }),
      queryClient.invalidateQueries({ queryKey: ["ledger-entries"] }),
    ]);
  }

  function handleAddKey(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = newKeyValue.trim();
    if (trimmed.length < 5) {
      toast.error("Informe uma chave Pix válida.");
      return;
    }
    createKey.mutate(
      { keyType: newKeyType, keyValue: trimmed },
      {
        onSuccess: (created) => {
          setSelectedKeyId(created.id);
          setNewKeyValue("");
          setKeyDialogOpen(false);
          toast.success("Chave Pix cadastrada");
        },
        onError: (err) => {
          toast.error(err.message);
        },
      },
    );
  }

  return (
    <div>
      <PageHeader
        title="Saques"
        description="Solicite saques via Pix a partir do seu saldo disponível no ledger."
        action={
          <button
            type="button"
            onClick={() => {
              setKeyDialogOpen(true);
            }}
            className="rounded-xl border border-input bg-secondary px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-accent-foreground"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="size-4" /> Cadastrar chave Pix
            </span>
          </button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Saldo disponível</span>
              <Wallet className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold neon-text">
              {balancesQuery.isLoading ? "…" : formatBRL(availableCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Calculado em tempo real no servidor</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Taxa de saque</span>
              <Banknote className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">
              {withdrawalFeeCents === 0 ? "Grátis" : formatBRL(withdrawalFeeCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Transparência total antes de confirmar</p>
          </div>
        </TiltCard>

        <TiltCard max={4} className="glass glass-lit rounded-2xl">
          <div className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Prazo estimado</span>
              <Clock className="size-4 text-accent-foreground" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold text-foreground">Até 1 dia útil</p>
            <p className="mt-1 text-xs text-muted-foreground">Sujeito à liquidação do PSP</p>
          </div>
        </TiltCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass glass-lit rounded-3xl p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-foreground">Solicitar saque via Pix</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            O valor solicitado é reservado imediatamente no ledger até a conclusão do repasse.
          </p>

          {keysQuery.isLoading ? (
            <Skeleton className="mt-6 h-40 rounded-2xl" />
          ) : keys.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-border bg-secondary/40 p-5 text-center">
              <p className="text-sm text-foreground">Você ainda não cadastrou nenhuma chave Pix.</p>
              <button
                type="button"
                onClick={() => {
                  setKeyDialogOpen(true);
                }}
                className="btn-neon mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Plus className="size-4" /> Cadastrar primeira chave
              </button>
            </div>
          ) : (
            <form onSubmit={handleOpenConfirm} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="wd-key">Chave Pix de destino</Label>
                <select
                  id="wd-key"
                  className={`${selectClass} h-10 w-full`}
                  value={selectedKeyId}
                  onChange={(e) => {
                    setSelectedKeyId(e.target.value);
                  }}
                >
                  {keys.map((k) => (
                    <option key={k.id} value={k.id}>
                      {PIX_KEY_TYPE_LABEL[k.key_type]} — {k.key_value}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wd-amount">Valor do saque (R$)</Label>
                <Input
                  id="wd-amount"
                  required
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                  }}
                  placeholder="100,00"
                />
              </div>

              {parsedAmountCents === null ? null : (
                <div className="space-y-1 rounded-2xl border border-border bg-secondary/40 p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Solicitado</span>
                    <span className="font-mono text-foreground">{formatBRL(parsedAmountCents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxa</span>
                    <span className="font-mono text-foreground">{formatBRL(withdrawalFeeCents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 font-semibold">
                    <span className="text-foreground">Valor líquido</span>
                    <span className="font-mono neon-text">{formatBRL(netCents)}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || availableCents === 0}
                className="btn-neon flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-50"
              >
                <ShieldCheck className="size-4" />
                {submitting ? "Processando…" : "Solicitar saque"}
              </button>
            </form>
          )}
        </section>

        <section className="glass glass-lit rounded-3xl p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-foreground">Histórico de saques</h2>
          {withdrawalsQuery.isLoading ? (
            <Skeleton className="mt-4 h-52 rounded-2xl" />
          ) : withdrawals.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={<Banknote className="size-6" />}
                title="Nenhum saque solicitado"
                description="Suas solicitações de saque aparecerão aqui com acompanhamento de status."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {withdrawals.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {w.payout_key === null
                        ? "Chave Pix"
                        : `${PIX_KEY_TYPE_LABEL[w.payout_key.key_type]} · ${w.payout_key.key_value}`}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Solicitado em {formatDateTime(w.created_at)}
                      {w.fee_cents > 0 ? ` · Taxa ${formatBRL(w.fee_cents)}` : ""}
                    </p>
                    {w.rejected_reason === null ? null : (
                      <p className="mt-1 text-xs text-red-400">Motivo: {w.rejected_reason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {formatBRL(w.amount_cents)}
                    </span>
                    <Badge variant="outline" className={STATUS_STYLE[w.status]}>
                      {WITHDRAWAL_STATUS_LABEL[w.status]}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={keyDialogOpen} onOpenChange={setKeyDialogOpen}>
        <DialogContent className="glass border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova chave Pix</DialogTitle>
            <DialogDescription>
              Cadastre a chave Pix onde deseja receber seus saques. Por segurança, chaves cadastradas não são editáveis.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddKey} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pix-type">Tipo de chave</Label>
              <select
                id="pix-type"
                className={`${selectClass} h-10 w-full`}
                value={newKeyType}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "cpf" || val === "cnpj" || val === "email" || val === "phone" || val === "random") {
                    setNewKeyType(val);
                  }
                }}
              >
                <option value="cpf">CPF</option>
                <option value="cnpj">CNPJ</option>
                <option value="email">E-mail</option>
                <option value="phone">Telefone</option>
                <option value="random">Chave aleatória</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pix-value">Chave Pix *</Label>
              <Input
                id="pix-value"
                required
                value={newKeyValue}
                onChange={(e) => {
                  setNewKeyValue(e.target.value);
                }}
                placeholder="Informe sua chave Pix"
              />
            </div>
            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setKeyDialogOpen(false);
                }}
                className="rounded-xl border border-input px-4 py-2 text-sm text-muted-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={createKey.isPending}
                className="btn-neon rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {createKey.isPending ? "Salvando…" : "Salvar chave"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="glass border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar solicitação de saque?</AlertDialogTitle>
            <AlertDialogDescription>
              {parsedAmountCents === null
                ? ""
                : `Você está solicitando ${formatBRL(parsedAmountCents)} (taxa ${formatBRL(withdrawalFeeCents)}, líquido ${formatBRL(netCents)}). O valor será reservado do seu saldo disponível imediatamente.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                void handleConfirmWithdrawal();
              }}
              className="btn-neon"
            >
              Confirmar saque
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
