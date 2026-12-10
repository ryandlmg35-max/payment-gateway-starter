import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createPixCheckoutCharge,
  getCheckoutBySlug,
  getCheckoutStatus,
} from "@/lib/checkout.functions";
import { formatCPF, formatPhoneBR, isValidCPF } from "@/lib/cpf";
import { formatBRL, formatDateTime } from "@/lib/format";
import { centsToInput, parseBRLToCents } from "@/lib/money";
import type { PSPPaymentStatus } from "@/lib/psp/types";

const checkoutSearchSchema = z.object({
  amount: z.string().optional(),
  title: z.string().optional(),
  ref: z.string().optional(),
});

export const Route = createFileRoute("/c/$slug")({
  validateSearch: checkoutSearchSchema,
  loader: ({ params }) => getCheckoutBySlug({ data: { slug: params.slug } }),
  component: CheckoutPage,
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData === null || loaderData === undefined ? "Checkout — VEXLI" : `${loaderData.productName} — VEXLI` },
      { name: "description", content: "Checkout seguro via Pix." },
    ],
  }),
});

interface ActiveCharge {
  transactionId: string;
  status: PSPPaymentStatus;
  qrCodeBase64: string;
  copyPaste: string;
  expiresAt: string | null;
}

function CheckoutPage(): ReactElement {
  const checkout = Route.useLoaderData();
  const search = Route.useSearch();

  const urlAmountCents =
    checkout !== null && checkout.allowDynamicAmount && search.amount !== undefined
      ? parseBRLToCents(search.amount)
      : null;

  const [customAmountInput, setCustomAmountInput] = useState<string>(() => {
    if (urlAmountCents !== null) {
      return centsToInput(urlAmountCents);
    }
    return checkout === null ? "" : centsToInput(checkout.priceCents);
  });

  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [charge, setCharge] = useState<ActiveCharge | null>(null);
  const [copied, setCopied] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  useEffect(() => {
    if (charge === null || charge.status !== "pending") {
      return (): void => {
        // sem polling quando não há cobrança pendente
      };
    }
    const txId = charge.transactionId;
    const currentStatus = charge.status;
    async function poll(): Promise<void> {
      const res = await getCheckoutStatus({ data: { transactionId: txId } });
      if (res !== null && res.status !== currentStatus) {
        setCharge((prev) => (prev === null ? null : { ...prev, status: res.status }));
        if (res.status === "paid") {
          toast.success("Pagamento aprovado!");
        }
      }
    }
    const timer = window.setInterval(() => {
      void poll();
    }, 5000);
    return () => {
      window.clearInterval(timer);
    };
  }, [charge]);

  if (checkout === null) {
    return (
      <main className="bg-aurora flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <Logo />
        <div className="glass glass-lit mt-8 max-w-md rounded-3xl p-8">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-secondary text-muted-foreground">
            <AlertCircle className="size-6" />
          </div>
          <h1 className="text-xl font-semibold text-foreground">Link indisponível</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este link de pagamento foi desativado ou não existe. Confirme o endereço com o vendedor.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-xl border border-input px-4 py-2 text-sm text-foreground hover:bg-secondary"
          >
            Voltar ao início
          </Link>
        </div>
      </main>
    );
  }

  const displayTitle =
    checkout.allowDynamicAmount && search.title !== undefined && search.title.trim() !== ""
      ? search.title.trim()
      : checkout.productName;

  const activeAmountCents = checkout.allowDynamicAmount
    ? (parseBRLToCents(customAmountInput) ?? checkout.priceCents)
    : checkout.priceCents;

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (checkout === null) {
      return;
    }
    setFormError(null);

    if (method === "card") {
      setFormError("Pagamento com cartão ainda não está habilitado para este vendedor. Utilize Pix.");
      return;
    }
    if (checkout.allowDynamicAmount) {
      const parsed = parseBRLToCents(customAmountInput);
      if (parsed === null || parsed < 100) {
        setFormError("Informe um valor válido de pelo menos R$ 1,00.");
        return;
      }
    }
    if (name.trim().length < 2) {
      setFormError("Informe seu nome completo.");
      return;
    }
    if (!isValidCPF(cpf)) {
      setFormError("CPF inválido. Verifique os 11 dígitos.");
      return;
    }

    setSubmitting(true);
    const result = await createPixCheckoutCharge({
      data: {
        slug: checkout.slug,
        buyerName: name.trim(),
        buyerEmail: email.trim(),
        buyerCpf: cpf,
        buyerPhone: phone.trim() === "" ? undefined : phone.trim(),
        idempotencyKey,
        customAmountCents: checkout.allowDynamicAmount ? activeAmountCents : undefined,
        customTitle:
          checkout.allowDynamicAmount && search.title !== undefined && search.title.trim() !== ""
            ? search.title.trim()
            : undefined,
        externalRef: search.ref,
      },
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.message);
      toast.error(result.message);
      return;
    }

    setCharge({
      transactionId: result.transactionId,
      status: result.status,
      qrCodeBase64: result.qrCodeBase64,
      copyPaste: result.copyPaste,
      expiresAt: result.expiresAt,
    });
    toast.success("QR Code Pix gerado");
  }

  async function handleCopyPix(): Promise<void> {
    if (charge === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(charge.copyPaste);
      setCopied(true);
      toast.success("Código Pix copiado");
      window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      toast.error("Não foi possível copiar o código.");
    }
  }

  function handleRetry(): void {
    setCharge(null);
    setFormError(null);
    setIdempotencyKey(crypto.randomUUID());
  }

  return (
    <div className="bg-aurora relative min-h-screen overflow-x-clip px-4 py-6 sm:py-10">
      <div className="bg-grid pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto max-w-5xl">
        <header className="mb-8 flex items-center justify-between">
          <Link to="/">
            <Logo size={28} />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs text-emerald-300">
            <Lock className="size-3.5" /> Ambiente seguro
          </span>
        </header>

        {charge !== null && charge.status === "paid" ? (
          <section className="glass glass-lit mx-auto max-w-lg rounded-3xl p-8 text-center">
            <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="size-9" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">Pagamento aprovado!</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Recebemos a confirmação do seu pagamento para <strong className="text-foreground">{displayTitle}</strong>.
            </p>
            <div className="mt-6 rounded-2xl border border-border bg-secondary/50 p-4 text-left text-xs">
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Valor pago</span>
                <span className="font-mono font-semibold text-foreground">{formatBRL(activeAmountCents)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Transação</span>
                <span className="font-mono text-foreground">{charge.transactionId.slice(0, 12)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Comprador</span>
                <span className="text-foreground">{email}</span>
              </div>
            </div>
          </section>
        ) : charge !== null && (charge.status === "failed" || charge.status === "canceled") ? (
          <section className="glass glass-lit mx-auto max-w-lg rounded-3xl p-8 text-center">
            <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-red-500/15 text-red-400">
              <XCircle className="size-9" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">Pagamento não concluído</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              A cobrança foi recusada ou expirou. Você pode gerar um novo código Pix abaixo.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="btn-neon mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <RefreshCw className="size-4" /> Tentar novamente
            </button>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Resumo do produto */}
            <aside className="lg:col-span-5">
              <div className="glass glass-lit overflow-hidden rounded-3xl">
                {checkout.productImageUrl === null ? null : (
                  <div className="relative h-52 w-full bg-secondary/60">
                    <img
                      src={checkout.productImageUrl}
                      alt={displayTitle}
                      className="size-full object-cover"
                    />
                    {checkout.isStandalone ? null : (
                      <Badge
                        variant="outline"
                        className="absolute left-4 top-4 border-white/15 bg-black/65 text-[11px] text-foreground backdrop-blur-md"
                      >
                        {checkout.productKind === "digital" ? "Produto digital" : "Produto físico"}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                      Resumo do pedido
                    </span>
                    {checkout.productImageUrl === null && !checkout.isStandalone ? (
                      <Badge variant="outline" className="border-border bg-secondary/60 text-[11px]">
                        {checkout.productKind === "digital" ? "Digital" : "Físico"}
                      </Badge>
                    ) : null}
                  </div>

                  <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-foreground">{displayTitle}</h1>
                  {checkout.productDescription === null ? null : (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {checkout.productDescription}
                    </p>
                  )}

                  <div className="mt-6 flex items-baseline justify-between border-t border-border pt-5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">Total</span>
                    <span className="neon-text font-mono text-3xl font-semibold">
                      {formatBRL(activeAmountCents)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-accent-foreground" />
                <span>Confirmação automática pelo servidor após aprovação no PSP.</span>
              </div>
            </aside>

            {/* Formulário ou QR Code Pix */}
            <section className="lg:col-span-7">
              {charge === null ? (
                <form
                  onSubmit={(e) => {
                    void handleSubmit(e);
                  }}
                  className="glass glass-lit rounded-3xl p-6 sm:p-8"
                >
                  <h2 className="text-lg font-semibold text-foreground">Dados do comprador</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Usados apenas para emitir a cobrança e enviar o comprovante.
                  </p>

                  {checkout.pspConfigured ? null : (
                    <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                      <p className="font-semibold">Ambiente aguardando credenciais do PSP (sandbox)</p>
                      <p className="mt-1 text-amber-200/80">
                        Configure <code className="font-mono">MP_ACCESS_TOKEN</code> e{" "}
                        <code className="font-mono">MP_WEBHOOK_SECRET</code> nas variáveis de ambiente do servidor para gerar cobranças Pix reais em sandbox.
                      </p>
                    </div>
                  )}

                  <div className="mt-5 space-y-4">
                    {checkout.allowDynamicAmount ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="buyer-amount">
                          {urlAmountCents === null ? "Valor a pagar (R$) *" : "Valor detectado pela loja (R$) *"}
                        </Label>
                        <Input
                          id="buyer-amount"
                          required
                          inputMode="decimal"
                          value={customAmountInput}
                          onChange={(e) => {
                            setCustomAmountInput(e.target.value);
                          }}
                          placeholder="50,00"
                          className="font-mono text-base"
                        />
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <Label htmlFor="buyer-name">Nome completo *</Label>
                      <Input
                        id="buyer-name"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                        }}
                        placeholder="Seu nome completo"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="buyer-email">E-mail *</Label>
                      <Input
                        id="buyer-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                        }}
                        placeholder="voce@email.com"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="buyer-cpf">CPF *</Label>
                        <Input
                          id="buyer-cpf"
                          required
                          inputMode="numeric"
                          value={cpf}
                          onChange={(e) => {
                            setCpf(formatCPF(e.target.value));
                          }}
                          placeholder="000.000.000-00"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="buyer-phone">Telefone (opcional)</Label>
                        <Input
                          id="buyer-phone"
                          inputMode="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => {
                            setPhone(formatPhoneBR(e.target.value));
                          }}
                          placeholder="(11) 99999-9999"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6">
                    <Label>Forma de pagamento</Label>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMethod("pix");
                        }}
                        className={
                          method === "pix"
                            ? "neon-glow flex items-center gap-3 rounded-2xl border border-primary bg-accent/60 p-4 text-left"
                            : "flex items-center gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-left hover:border-white/20"
                        }
                      >
                        <QrCode className="size-5 text-accent-foreground" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">Pix</p>
                          <p className="text-[11px] text-muted-foreground">Aprovação imediata</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMethod("card");
                        }}
                        className={
                          method === "card"
                            ? "neon-glow flex items-center gap-3 rounded-2xl border border-primary bg-accent/60 p-4 text-left"
                            : "flex items-center gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-left hover:border-white/20"
                        }
                      >
                        <CreditCard className="size-5 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">Cartão de crédito</p>
                          <p className="text-[11px] text-muted-foreground">
                            {checkout.capabilities.card ? "Tokenizado no PSP" : "Em breve via PSP"}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {formError === null ? null : (
                    <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-neon mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-50"
                  >
                    <QrCode className="size-4" />
                    {submitting
                      ? "Gerando cobrança Pix…"
                      : `Pagar ${formatBRL(activeAmountCents)} com Pix`}
                  </button>
                </form>
              ) : (
                <div className="glass glass-lit rounded-3xl p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-foreground">Pague com Pix</h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
                      <Clock className="size-3.5" /> Aguardando pagamento
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-muted-foreground">
                    Escaneie o QR Code no aplicativo do seu banco ou copie o código abaixo. Esta página atualiza automaticamente assim que o pagamento for confirmado.
                  </p>

                  <div className="mt-6 flex flex-col items-center">
                    <div className="rounded-2xl bg-white p-4 shadow-xl">
                      <img
                        src={`data:image/png;base64,${charge.qrCodeBase64}`}
                        alt="QR Code Pix"
                        className="size-52 sm:size-60"
                      />
                    </div>
                    {charge.expiresAt === null ? null : (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Expira em {formatDateTime(charge.expiresAt)}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 space-y-2">
                    <Label>Pix Copia e Cola</Label>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={charge.copyPaste}
                        className="font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyPix();
                        }}
                        className="btn-neon inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                      >
                        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                        {copied ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
