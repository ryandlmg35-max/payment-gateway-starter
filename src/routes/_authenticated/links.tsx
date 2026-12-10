import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { TiltCard } from "@/components/fx/tilt-card";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBRL, formatDateTime } from "@/lib/format";
import {
  createMyApiKey,
  createStandalonePaymentLink,
  listMyApiKeys,
  revokeMyApiKey,
  STANDALONE_DYNAMIC_CATEGORY,
} from "@/lib/links.functions";
import { centsToInput, generateSlug, normalizeSlug, parseBRLToCents, SLUG_PATTERN } from "@/lib/money";
import {
  useCreatePaymentLink,
  usePaymentLinks,
  useUpdatePaymentLink,
} from "@/lib/use-payment-links";
import type { PaymentLinkWithProduct } from "@/lib/use-payment-links";
import { useProducts } from "@/lib/use-products";

const searchSchema = z.object({
  product: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/links")({
  validateSearch: searchSchema,
  component: LinksPage,
  head: () => ({
    meta: [
      { title: "Links & API de Checkout — VEXLI" },
      { name: "description", content: "Crie links de pagamento com ou sem produto e integre a API de checkout na sua loja." },
      { property: "og:title", content: "Links & API de Checkout — VEXLI" },
      { property: "og:description", content: "Crie links de pagamento com ou sem produto e integre a API de checkout na sua loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type LinkCreateMode = "dynamic" | "fixed" | "product";

interface LinkFormState {
  mode: LinkCreateMode;
  productId: string;
  title: string;
  description: string;
  slug: string;
  price: string;
  active: boolean;
}

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function getSiteOrigin(): string {
  if (typeof window === "undefined") {
    return "https://seu-dominio.com";
  }
  return window.location.origin;
}

function buildCheckoutUrl(slug: string): string {
  if (typeof window === "undefined") {
    return `/c/${slug}`;
  }
  return `${window.location.origin}/c/${slug}`;
}

function LinksPage(): ReactElement {
  const { product: preselectedProduct } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: linksData, isLoading: loadingLinks, error: linksError } = usePaymentLinks();
  const { data: productsData, isLoading: loadingProducts } = useProducts();
  const apiKeysQuery = useQuery({
    queryKey: ["my-api-keys"],
    queryFn: () => listMyApiKeys(),
  });

  const createLink = useCreatePaymentLink();
  const updateLink = useUpdatePaymentLink();

  const products = useMemo(() => productsData ?? [], [productsData]);
  const links = useMemo(() => linksData ?? [], [linksData]);
  const apiKeys = apiKeysQuery.data ?? [];

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentLinkWithProduct | null>(null);
  const [submittingStandalone, setSubmittingStandalone] = useState(false);
  const [form, setForm] = useState<LinkFormState>({
    mode: "dynamic",
    productId: "",
    title: "",
    description: "",
    slug: "",
    price: "50,00",
    active: true,
  });
  const [formError, setFormError] = useState<string | null>(null);

  // API Key creation state
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedProduct === undefined || products.length === 0) {
      return;
    }
    const found = products.find((p) => p.id === preselectedProduct);
    if (found === undefined) {
      return;
    }
    setEditing(null);
    setForm({
      mode: "product",
      productId: found.id,
      title: found.name,
      description: "",
      slug: generateSlug(found.name),
      price: centsToInput(found.price_cents),
      active: true,
    });
    setFormError(null);
    setDialogOpen(true);
    void navigate({ to: "/links", search: {}, replace: true });
  }, [preselectedProduct, products, navigate]);

  const filteredLinks = useMemo(() => {
    return links.filter((l) => {
      if (statusFilter === "active") {
        return l.active;
      }
      if (statusFilter === "inactive") {
        return !l.active;
      }
      return true;
    });
  }, [links, statusFilter]);

  const summary = useMemo(() => {
    const activeCount = links.filter((l) => l.active).length;
    const totalSales = links.reduce((sum, l) => sum + l.sales_count, 0);
    return { total: links.length, activeCount, totalSales };
  }, [links]);

  const firstDynamicLink = useMemo(
    () => links.find((l) => l.product?.category === STANDALONE_DYNAMIC_CATEGORY) ?? null,
    [links],
  );

  function openCreate(): void {
    const first = products[0];
    setEditing(null);
    setForm({
      mode: "dynamic",
      productId: first?.id ?? "",
      title: "",
      description: "",
      slug: generateSlug("checkout"),
      price: "50,00",
      active: true,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(link: PaymentLinkWithProduct): void {
    setEditing(link);
    setForm({
      mode: "product",
      productId: link.product_id,
      title: link.product?.name ?? "",
      description: "",
      slug: link.slug,
      price: centsToInput(link.price_cents),
      active: link.active,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function handleSelectProduct(productId: string): void {
    const found = products.find((p) => p.id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      price: found !== undefined && editing === null ? centsToInput(found.price_cents) : prev.price,
    }));
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const slug = normalizeSlug(form.slug);
    if (!SLUG_PATTERN.test(slug)) {
      setFormError("O código do link deve ter de 6 a 40 caracteres (letras minúsculas, números e hífen).");
      return;
    }
    const priceCents = parseBRLToCents(form.price);
    if (priceCents === null || priceCents < 100) {
      setFormError("Informe um valor válido de pelo menos R$ 1,00.");
      return;
    }

    if (editing !== null) {
      updateLink.mutate(
        {
          id: editing.id,
          input: {
            product_id: editing.product_id,
            slug,
            price_cents: priceCents,
            active: form.active,
          },
        },
        {
          onSuccess: () => {
            toast.success("Link atualizado");
            setDialogOpen(false);
          },
          onError: (err) => {
            setFormError(err.message);
            toast.error(err.message);
          },
        },
      );
      return;
    }

    if (form.mode === "product") {
      if (form.productId === "") {
        setFormError("Selecione um produto ou escolha Link Avulso / Dinâmico.");
        return;
      }
      createLink.mutate(
        {
          product_id: form.productId,
          slug,
          price_cents: priceCents,
          active: form.active,
        },
        {
          onSuccess: () => {
            toast.success("Link de pagamento criado");
            setDialogOpen(false);
          },
          onError: (err) => {
            setFormError(err.message);
            toast.error(err.message);
          },
        },
      );
      return;
    }

    const title = form.title.trim();
    if (title.length < 2) {
      setFormError("Informe um título para identificar o checkout (ex: Pagamento Loja).");
      return;
    }

    setSubmittingStandalone(true);
    const res = await createStandalonePaymentLink({
      data: {
        title,
        description: form.description.trim() === "" ? undefined : form.description.trim(),
        slug,
        mode: form.mode,
        priceCents,
        active: form.active,
      },
    });
    setSubmittingStandalone(false);

    if (!res.ok) {
      setFormError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success("Link de pagamento criado");
    setDialogOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["payment_links"] });
  }

  function handleToggleActive(link: PaymentLinkWithProduct): void {
    const next = !link.active;
    updateLink.mutate(
      { id: link.id, input: { active: next } },
      {
        onSuccess: () => {
          toast.success(next ? "Link ativado" : "Link desativado");
        },
        onError: (err) => {
          toast.error(err.message);
        },
      },
    );
  }

  async function handleCopyText(id: string, text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(label);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  }

  async function handleCreateApiKey(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const label = newKeyLabel.trim();
    if (label.length < 2) {
      toast.error("Dê um nome para a chave (ex: Minha Loja).");
      return;
    }
    setCreatingKey(true);
    const res = await createMyApiKey({ data: { label } });
    setCreatingKey(false);
    setRevealedKey(res.rawKey);
    setNewKeyLabel("");
    toast.success("Chave de API criada — copie agora, ela só aparece uma vez");
    await queryClient.invalidateQueries({ queryKey: ["my-api-keys"] });
  }

  async function handleRevokeKey(keyId: string): Promise<void> {
    await revokeMyApiKey({ data: { keyId } });
    toast.success("Chave de API revogada");
    await queryClient.invalidateQueries({ queryKey: ["my-api-keys"] });
  }

  if (linksError !== null) {
    return (
      <EmptyState
        icon={<Link2 className="size-6" />}
        title="Não foi possível carregar os links"
        description="Recarregue a página e tente novamente."
      />
    );
  }

  const loading = loadingLinks || loadingProducts;
  const saving = createLink.isPending || updateLink.isPending || submittingStandalone;
  const origin = getSiteOrigin();
  const sampleSlug = firstDynamicLink?.slug ?? "minha-loja-pix";

  const dynamicUrlSnippet = `${origin}/c/${sampleSlug}?amount=149.90&title=Camiseta+VEXLI&ref=PEDIDO-1042`;

  const jsApiSnippet = `// Crie um checkout VEXLI automaticamente com o valor do carrinho da sua loja
const res = await fetch("${origin}/api/v1/checkout", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${revealedKey ?? "vexli_live_SUA_CHAVE_AQUI"}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    amount_cents: 14990, // R$ 149,90 (em centavos)
    title: "Pedido #1042 — Minha Loja",
    external_reference: "PEDIDO-1042",
    mode: "hosted", // ou "pix_direct" + payer para gerar QR Code direto na sua tela
  }),
});
const { checkout_url } = await res.json();
window.location.href = checkout_url;`;

  const htmlButtonSnippet = `<a href="${dynamicUrlSnippet}" target="_blank" rel="noopener">
  Pagar com Pix via VEXLI
</a>`;

  return (
    <div>
      <PageHeader
        title="Links & API de Checkout"
        description="Crie links de pagamento com ou sem produto cadastrado, aceite valor dinâmico da sua loja ou integre direto via API."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="btn-neon inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="size-4" /> Novo link
          </button>
        }
      />

      <Tabs defaultValue="links">
        <TabsList className="glass mb-6 border border-border bg-card/80">
          <TabsTrigger value="links" className="gap-1.5">
            <Link2 className="size-3.5" /> Meus Links
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-1.5">
            <Code2 className="size-3.5" /> API & Integrar na Loja
          </TabsTrigger>
        </TabsList>

        <TabsContent value="links">
          {!loading && links.length > 0 ? (
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              <TiltCard max={4} className="glass glass-lit rounded-2xl">
                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Total de links</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.total}</p>
                </div>
              </TiltCard>
              <TiltCard max={4} className="glass glass-lit rounded-2xl">
                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Ativos</p>
                  <p className="mt-2 font-mono text-2xl font-semibold neon-text">{summary.activeCount}</p>
                </div>
              </TiltCard>
              <TiltCard max={4} className="glass glass-lit rounded-2xl">
                <div className="p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Vendas via links</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-foreground">{summary.totalSales}</p>
                </div>
              </TiltCard>
            </div>
          ) : null}

          {!loading && links.length > 0 ? (
            <div className="mb-5 flex items-center justify-end">
              <select
                aria-label="Filtrar links por status"
                className={selectClass}
                value={statusFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStatusFilter(val === "active" || val === "inactive" ? val : "all");
                }}
              >
                <option value="all">Todos os links</option>
                <option value="active">Ativos</option>
                <option value="inactive">Desativados</option>
              </select>
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded-3xl" />
              ))}
            </div>
          ) : filteredLinks.length === 0 ? (
            <EmptyState
              icon={<Link2 className="size-6" />}
              title={links.length === 0 ? "Nenhum link de pagamento criado" : "Nenhum link neste filtro"}
              description={
                links.length === 0
                  ? "Crie agora um link avulso ou dinâmico para sua loja — não precisa cadastrar produto antes."
                  : "Altere o filtro acima para ver os demais links."
              }
              action={
                links.length === 0 ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="btn-neon inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    <Plus className="size-4" /> Criar primeiro link
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredLinks.map((link) => {
                const url = buildCheckoutUrl(link.slug);
                const copied = copiedId === link.id;
                const isDynamic = link.product?.category === STANDALONE_DYNAMIC_CATEGORY;
                return (
                  <div
                    key={link.id}
                    className="glass glass-lit flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary">
                        {link.product?.image_url === null || link.product?.image_url === undefined ? (
                          isDynamic ? (
                            <Zap className="size-5 text-primary" />
                          ) : (
                            <Link2 className="size-5 text-accent-foreground" />
                          )
                        ) : (
                          <img
                            src={link.product.image_url}
                            alt={link.product.name}
                            className="size-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {link.product?.name ?? "Link de pagamento"}
                          </h3>
                          {isDynamic ? (
                            <Badge variant="outline" className="border-primary/40 bg-accent/50 text-[11px] text-accent-foreground">
                              Dinâmico / Loja
                            </Badge>
                          ) : null}
                          <Badge
                            variant="outline"
                            className={
                              link.active
                                ? "border-emerald-500/40 bg-emerald-950/60 text-[11px] text-emerald-300"
                                : "border-border bg-secondary text-[11px] text-muted-foreground"
                            }
                          >
                            {link.active ? "Ativo" : "Desativado"}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate font-mono text-xs text-accent-foreground">{url}</p>
                        {isDynamic ? (
                          <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                            Aceita ?amount=99.90&amp;title=Seu+Produto ou valor livre
                          </p>
                        ) : null}
                        <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <ShoppingBag className="size-3.5" /> {link.sales_count}{" "}
                            {link.sales_count === 1 ? "venda" : "vendas"}
                          </span>
                          <span>Criado em {formatDateTime(link.created_at)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <span className="font-mono text-lg font-semibold text-foreground">
                        {isDynamic ? "Valor livre" : formatBRL(link.price_cents)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyText(link.id, url, "URL copiada para a área de transferência");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-accent-foreground"
                        >
                          {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                          {copied ? "Copiado" : "Copiar URL"}
                        </button>
                        <Link
                          to="/c/$slug"
                          params={{ slug: link.slug }}
                          target="_blank"
                          title="Abrir checkout"
                          className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-accent-foreground"
                        >
                          <ExternalLink className="size-4" />
                        </Link>
                        <button
                          type="button"
                          title="Editar link"
                          onClick={() => {
                            openEdit(link);
                          }}
                          className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <Switch
                          aria-label={link.active ? "Desativar link" : "Ativar link"}
                          checked={link.active}
                          onCheckedChange={() => {
                            handleToggleActive(link);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="api" className="space-y-6">
          {/* Chaves de API */}
          <section className="glass glass-lit rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <KeyRound className="size-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-foreground">Chaves de API (Checkout VEXLI)</h2>
                  <p className="text-xs text-muted-foreground">
                    Use no backend da sua loja ou projeto para gerar checkouts e cobranças Pix automaticamente com o valor do carrinho.
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                void handleCreateApiKey(e);
              }}
              className="mt-5 flex flex-wrap gap-2"
            >
              <Input
                value={newKeyLabel}
                onChange={(e) => {
                  setNewKeyLabel(e.target.value);
                }}
                placeholder="Nome da integração (ex: Minha Loja, Bot Telegram, Site)"
                className="max-w-sm"
              />
              <button
                type="submit"
                disabled={creatingKey}
                className="btn-neon rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {creatingKey ? "Gerando…" : "Gerar chave de API"}
              </button>
            </form>

            {revealedKey === null ? null : (
              <div className="mt-4 rounded-2xl border border-primary/40 bg-accent/40 p-4">
                <p className="text-xs font-semibold text-accent-foreground">
                  Copie sua chave agora — por segurança ela não será exibida novamente:
                </p>
                <div className="mt-2 flex gap-2">
                  <Input readOnly value={revealedKey} className="font-mono text-xs" />
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyText("revealed-key", revealedKey, "Chave de API copiada");
                    }}
                    className="btn-neon shrink-0 rounded-xl px-4 text-xs font-semibold"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}

            {apiKeys.length > 0 ? (
              <ul className="mt-5 divide-y divide-border">
                {apiKeys.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-foreground">{k.label}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {k.prefix}•••••••• · Criada em {formatDateTime(k.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={k.active ? "text-emerald-300" : "text-muted-foreground"}>
                        {k.active ? "Ativa" : "Revogada"}
                      </Badge>
                      {k.active ? (
                        <button
                          type="button"
                          title="Revogar chave"
                          onClick={() => {
                            void handleRevokeKey(k.id);
                          }}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* Opção 1: Integração instantânea via URL dinâmica (zero backend) */}
          <section className="glass glass-lit rounded-3xl p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  1. Link dinâmico para loja (sem precisar de backend)
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Crie um link no modo <strong>Dinâmico / Loja</strong> e passe <code className="font-mono">?amount=</code> e{" "}
                  <code className="font-mono">&amp;title=</code> direto do botão da sua loja. O checkout VEXLI detecta o valor automaticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleCopyText("html-snippet", htmlButtonSnippet, "Código HTML copiado");
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50"
              >
                {copiedId === "html-snippet" ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                Copiar HTML
              </button>
            </div>
            <pre className="mt-4 overflow-x-auto rounded-2xl border border-border bg-[#070709] p-4 font-mono text-xs text-zinc-200">
              <code>{htmlButtonSnippet}</code>
            </pre>
          </section>

          {/* Opção 2: API REST POST /api/v1/checkout */}
          <section className="glass glass-lit rounded-3xl p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  2. API REST de Checkout (POST /api/v1/checkout)
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Crie sessões de checkout com valor travado no servidor (<code className="font-mono">mode: &quot;hosted&quot;</code>) ou gere o QR Code Pix direto no seu site (<code className="font-mono">mode: &quot;pix_direct&quot;</code>). Consulte o status com <code className="font-mono">GET /api/v1/checkout?id=UUID</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleCopyText("js-snippet", jsApiSnippet, "Código JavaScript copiado");
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50"
              >
                {copiedId === "js-snippet" ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                Copiar JS
              </button>
            </div>
            <pre className="mt-4 overflow-x-auto rounded-2xl border border-border bg-[#070709] p-4 font-mono text-xs text-zinc-200">
              <code>{jsApiSnippet}</code>
            </pre>
          </section>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass max-h-[90vh] overflow-y-auto border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === null ? "Novo link de pagamento" : "Editar link"}</DialogTitle>
            <DialogDescription>
              {editing === null
                ? "Crie um link direto para receber pagamentos — com valor dinâmico da loja, valor fixo ou vinculado a um produto."
                : "Atualize o preço, código da URL ou status do link."}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            className="space-y-4"
          >
            {editing === null ? (
              <div className="space-y-1.5">
                <Label>Tipo de link</Label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, mode: "dynamic" }));
                    }}
                    className={
                      form.mode === "dynamic"
                        ? "rounded-xl border border-primary bg-accent/60 px-2.5 py-2 text-xs font-semibold text-foreground"
                        : "rounded-xl border border-border bg-secondary/40 px-2.5 py-2 text-xs text-muted-foreground hover:text-foreground"
                    }
                  >
                    Dinâmico / Loja
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, mode: "fixed" }));
                    }}
                    className={
                      form.mode === "fixed"
                        ? "rounded-xl border border-primary bg-accent/60 px-2.5 py-2 text-xs font-semibold text-foreground"
                        : "rounded-xl border border-border bg-secondary/40 px-2.5 py-2 text-xs text-muted-foreground hover:text-foreground"
                    }
                  >
                    Avulso fixo
                  </button>
                  <button
                    type="button"
                    disabled={products.length === 0}
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        mode: "product",
                        productId: prev.productId === "" ? (products[0]?.id ?? "") : prev.productId,
                      }));
                    }}
                    className={
                      form.mode === "product"
                        ? "rounded-xl border border-primary bg-accent/60 px-2.5 py-2 text-xs font-semibold text-foreground"
                        : "rounded-xl border border-border bg-secondary/40 px-2.5 py-2 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
                    }
                  >
                    De produto
                  </button>
                </div>
              </div>
            ) : null}

            {editing === null && form.mode === "product" ? (
              <div className="space-y-1.5">
                <Label htmlFor="link-product">Produto *</Label>
                <select
                  id="link-product"
                  className={`${selectClass} h-10 w-full`}
                  value={form.productId}
                  onChange={(e) => {
                    handleSelectProduct(e.target.value);
                  }}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatBRL(p.price_cents)})
                    </option>
                  ))}
                </select>
              </div>
            ) : editing === null ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="link-title">Nome / Título do checkout *</Label>
                  <Input
                    id="link-title"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, title: e.target.value }));
                    }}
                    placeholder={
                      form.mode === "dynamic" ? "Ex: Checkout Minha Loja" : "Ex: Consultoria 1h"
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="link-desc">Descrição (opcional)</Label>
                  <Input
                    id="link-desc"
                    maxLength={200}
                    value={form.description}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, description: e.target.value }));
                    }}
                    placeholder="Ex: Pagamento rápido via Pix"
                  />
                </div>
              </>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="link-price">
                {editing === null && form.mode === "dynamic"
                  ? "Valor padrão sugerido (R$) *"
                  : "Preço no checkout (R$) *"}
              </Label>
              <Input
                id="link-price"
                required
                inputMode="decimal"
                value={form.price}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, price: e.target.value }));
                }}
                placeholder="97,00"
              />
              {editing === null && form.mode === "dynamic" ? (
                <p className="text-[11px] text-muted-foreground">
                  Se sua loja passar <code className="font-mono">?amount=149.90</code> na URL, esse valor é detectado automaticamente; se não passar, o cliente pode digitar quanto quer pagar.
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="link-slug">Código da URL *</Label>
                <button
                  type="button"
                  onClick={() => {
                    const base = form.mode === "product" ? products.find((p) => p.id === form.productId)?.name : form.title;
                    setForm((prev) => ({ ...prev, slug: generateSlug(base === "" ? "checkout" : base) }));
                  }}
                  className="inline-flex items-center gap-1 text-xs text-accent-foreground hover:underline"
                >
                  <RefreshCw className="size-3" /> Gerar outro
                </button>
              </div>
              <Input
                id="link-slug"
                required
                minLength={6}
                maxLength={40}
                value={form.slug}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, slug: normalizeSlug(e.target.value) }));
                }}
                placeholder="minha-loja-pix"
                className="font-mono"
              />
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {buildCheckoutUrl(form.slug === "" ? "seu-codigo" : form.slug)}
              </p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-border bg-secondary/40 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">Link ativo</p>
                <p className="text-xs text-muted-foreground">Desative para pausar novas cobranças neste link.</p>
              </div>
              <Switch
                checked={form.active}
                onCheckedChange={(checked) => {
                  setForm((prev) => ({ ...prev, active: checked }));
                }}
              />
            </div>

            {formError === null ? null : <p className="text-sm text-destructive">{formError}</p>}

            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setDialogOpen(false);
                }}
                className="rounded-xl border border-input px-4 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-neon rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Salvando…" : editing === null ? "Criar link" : "Salvar alterações"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
