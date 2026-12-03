import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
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
import { formatBRL, formatDateTime } from "@/lib/format";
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
      { title: "Links de pagamento — Pixora" },
      { name: "description", content: "Crie e gerencie links exclusivos de checkout." },
      { property: "og:title", content: "Links de pagamento — Pixora" },
      { property: "og:description", content: "Crie e gerencie links exclusivos de checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

interface LinkFormState {
  productId: string;
  slug: string;
  price: string;
  active: boolean;
}

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function buildCheckoutUrl(slug: string): string {
  if (typeof window === "undefined") {
    return `/c/${slug}`;
  }
  return `${window.location.origin}/c/${slug}`;
}

function LinksPage(): ReactElement {
  const { product: preselectedProduct } = Route.useSearch();
  const navigate = useNavigate();

  const { data: linksData, isLoading: loadingLinks, error: linksError } = usePaymentLinks();
  const { data: productsData, isLoading: loadingProducts } = useProducts();
  const createLink = useCreatePaymentLink();
  const updateLink = useUpdatePaymentLink();

  const products = useMemo(() => productsData ?? [], [productsData]);
  const links = useMemo(() => linksData ?? [], [linksData]);

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentLinkWithProduct | null>(null);
  const [form, setForm] = useState<LinkFormState>({
    productId: "",
    slug: "",
    price: "",
    active: true,
  });
  const [formError, setFormError] = useState<string | null>(null);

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
      productId: found.id,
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

  function openCreate(): void {
    const first = products[0];
    setEditing(null);
    setForm({
      productId: first?.id ?? "",
      slug: generateSlug(first?.name),
      price: first === undefined ? "" : centsToInput(first.price_cents),
      active: true,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(link: PaymentLinkWithProduct): void {
    setEditing(link);
    setForm({
      productId: link.product_id,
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

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    if (form.productId === "") {
      setFormError("Selecione um produto.");
      return;
    }
    const slug = normalizeSlug(form.slug);
    if (!SLUG_PATTERN.test(slug)) {
      setFormError("O código do link deve ter de 6 a 40 caracteres (letras minúsculas, números e hífen).");
      return;
    }
    const priceCents = parseBRLToCents(form.price);
    if (priceCents === null) {
      setFormError("Informe um preço válido maior que zero.");
      return;
    }

    const payload = {
      product_id: form.productId,
      slug,
      price_cents: priceCents,
      active: form.active,
    };

    if (editing === null) {
      createLink.mutate(payload, {
        onSuccess: () => {
          toast.success("Link de pagamento criado");
          setDialogOpen(false);
        },
        onError: (err) => {
          setFormError(err.message);
          toast.error(err.message);
        },
      });
    } else {
      updateLink.mutate(
        { id: editing.id, input: payload },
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
    }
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

  async function handleCopy(link: PaymentLinkWithProduct): Promise<void> {
    const url = buildCheckoutUrl(link.slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(link.id);
      toast.success("URL copiada para a área de transferência");
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === link.id ? null : prev));
      }, 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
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
  const saving = createLink.isPending || updateLink.isPending;

  return (
    <div>
      <PageHeader
        title="Links de pagamento"
        description="Gere URLs exclusivas para seus produtos e acompanhe as vendas de cada link."
        action={
          products.length > 0 ? (
            <button
              type="button"
              onClick={openCreate}
              className="btn-neon inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="size-4" /> Novo link
            </button>
          ) : undefined
        }
      />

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
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="size-6" />}
          title="Cadastre um produto primeiro"
          description="Todo link de pagamento precisa estar associado a um produto seu."
          action={
            <Link
              to="/produtos"
              className="btn-neon inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Ir para Produtos
            </Link>
          }
        />
      ) : filteredLinks.length === 0 ? (
        <EmptyState
          icon={<Link2 className="size-6" />}
          title={links.length === 0 ? "Nenhum link de pagamento criado" : "Nenhum link neste filtro"}
          description={
            links.length === 0
              ? "Crie uma URL exclusiva de checkout para compartilhar no WhatsApp, Instagram ou site."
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
            return (
              <div
                key={link.id}
                className="glass glass-lit flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary">
                    {link.product?.image_url === null || link.product?.image_url === undefined ? (
                      <Link2 className="size-5 text-accent-foreground" />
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
                        {link.product?.name ?? "Produto"}
                      </h3>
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
                    {formatBRL(link.price_cents)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopy(link);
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === null ? "Novo link de pagamento" : "Editar link"}</DialogTitle>
            <DialogDescription>
              Escolha o produto, ajuste o preço e personalize o código da URL de checkout.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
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

            <div className="space-y-1.5">
              <Label htmlFor="link-price">Preço no checkout (R$) *</Label>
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
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="link-slug">Código da URL *</Label>
                <button
                  type="button"
                  onClick={() => {
                    const selected = products.find((p) => p.id === form.productId);
                    setForm((prev) => ({ ...prev, slug: generateSlug(selected?.name) }));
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
                placeholder="meu-produto-pix"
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
