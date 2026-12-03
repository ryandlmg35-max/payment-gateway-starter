import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Box,
  ImagePlus,
  Link2,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactElement, SyntheticEvent } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatBRL } from "@/lib/format";
import { centsToInput, parseBRLToCents } from "@/lib/money";
import {
  PRODUCT_KIND_LABEL,
  PRODUCT_STATUS_LABEL,
  uploadProductImage,
  useCreateProduct,
  useDeleteProduct,
  useProducts,
  useUpdateProduct,
} from "@/lib/use-products";
import type { Product, ProductKind, ProductStatus } from "@/lib/use-products";

export const Route = createFileRoute("/_authenticated/produtos")({
  component: ProdutosPage,
  head: () => ({
    meta: [
      { title: "Produtos — Pixora" },
      { name: "description", content: "Cadastre e gerencie seus produtos físicos e digitais." },
      { property: "og:title", content: "Produtos — Pixora" },
      { property: "og:description", content: "Cadastre e gerencie seus produtos físicos e digitais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

interface FormState {
  name: string;
  description: string;
  price: string;
  category: string;
  kind: ProductKind;
  status: ProductStatus;
  imageUrl: string | null;
}

const EMPTY_FORM: FormState = {
  name: "",
  description: "",
  price: "",
  category: "",
  kind: "digital",
  status: "active",
  imageUrl: null,
};

const selectClass =
  "rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function ProdutosPage(): ReactElement {
  const { data, isLoading, error } = useProducts();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus>("all");
  const [kindFilter, setKindFilter] = useState<"all" | ProductKind>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const products = useMemo(() => {
    const all = data ?? [];
    const q = query.trim().toLowerCase();
    return all.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) {
        return false;
      }
      if (kindFilter !== "all" && p.kind !== kindFilter) {
        return false;
      }
      if (q === "") {
        return true;
      }
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [data, query, statusFilter, kindFilter]);

  function openCreate(): void {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(product: Product): void {
    setEditing(product);
    setForm({
      name: product.name,
      description: product.description ?? "",
      price: centsToInput(product.price_cents),
      category: product.category ?? "",
      kind: product.kind,
      status: product.status,
      imageUrl: product.image_url,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleImageSelect(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    setUploading(true);
    setFormError(null);
    const result = await uploadProductImage(file);
    setUploading(false);
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
    if (result.error !== null) {
      setFormError(result.error);
      toast.error(result.error);
      return;
    }
    setForm((prev) => ({ ...prev, imageUrl: result.url }));
    toast.success("Imagem enviada");
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const name = form.name.trim();
    if (name.length === 0 || name.length > 120) {
      setFormError("Informe um nome entre 1 e 120 caracteres.");
      return;
    }
    const priceCents = parseBRLToCents(form.price);
    if (priceCents === null) {
      setFormError("Informe um preço válido maior que zero (ex: 97,00).");
      return;
    }

    const payload = {
      name,
      description: form.description.trim() === "" ? null : form.description.trim(),
      image_url: form.imageUrl,
      price_cents: priceCents,
      category: form.category.trim() === "" ? null : form.category.trim(),
      kind: form.kind,
      status: form.status,
    };

    if (editing === null) {
      createProduct.mutate(payload, {
        onSuccess: () => {
          toast.success("Produto cadastrado");
          setDialogOpen(false);
        },
        onError: (err) => {
          setFormError(err.message);
          toast.error(err.message);
        },
      });
    } else {
      updateProduct.mutate(
        { id: editing.id, input: payload },
        {
          onSuccess: () => {
            toast.success("Produto atualizado");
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

  function handleToggleStatus(product: Product): void {
    const next: ProductStatus = product.status === "active" ? "inactive" : "active";
    updateProduct.mutate(
      { id: product.id, input: { status: next } },
      {
        onSuccess: () => {
          toast.success(next === "active" ? "Produto ativado" : "Produto inativado");
        },
        onError: (err) => {
          toast.error(err.message);
        },
      },
    );
  }

  function handleConfirmDelete(): void {
    if (deleting === null) {
      return;
    }
    deleteProduct.mutate(deleting.id, {
      onSuccess: () => {
        toast.success("Produto excluído");
        setDeleting(null);
      },
      onError: (err) => {
        toast.error(err.message);
        setDeleting(null);
      },
    });
  }

  if (error !== null) {
    return (
      <EmptyState
        icon={<Package className="size-6" />}
        title="Não foi possível carregar os produtos"
        description="Recarregue a página e tente novamente."
      />
    );
  }

  const saving = createProduct.isPending || updateProduct.isPending;

  return (
    <div>
      <PageHeader
        title="Produtos"
        description="Cadastre produtos físicos ou digitais para gerar links de pagamento."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="btn-neon inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="size-4" /> Novo produto
          </button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            placeholder="Buscar por nome, categoria ou descrição…"
            className="rounded-xl pl-9"
          />
        </div>
        <select
          aria-label="Filtrar por status"
          className={selectClass}
          value={statusFilter}
          onChange={(e) => {
            const val = e.target.value;
            setStatusFilter(val === "active" || val === "inactive" ? val : "all");
          }}
        >
          <option value="all">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
        <select
          aria-label="Filtrar por tipo"
          className={selectClass}
          value={kindFilter}
          onChange={(e) => {
            const val = e.target.value;
            setKindFilter(val === "digital" || val === "physical" ? val : "all");
          }}
        >
          <option value="all">Todos os tipos</option>
          <option value="digital">Digital</option>
          <option value="physical">Físico</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-72 rounded-3xl" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="size-6" />}
          title={(data?.length ?? 0) === 0 ? "Nenhum produto cadastrado" : "Nenhum produto encontrado"}
          description={
            (data?.length ?? 0) === 0
              ? "Crie seu primeiro produto para começar a gerar links de pagamento."
              : "Ajuste os filtros ou a busca para encontrar seus produtos."
          }
          action={
            (data?.length ?? 0) === 0 ? (
              <button
                type="button"
                onClick={openCreate}
                className="btn-neon inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Plus className="size-4" /> Criar primeiro produto
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <TiltCard key={product.id} max={4} className="glass glass-lit flex flex-col overflow-hidden rounded-3xl">
              <div className="relative h-40 w-full overflow-hidden bg-secondary/60">
                {product.image_url === null ? (
                  <div className="flex size-full items-center justify-center bg-gradient-to-br from-primary/15 via-transparent to-secondary">
                    {product.kind === "digital" ? (
                      <Sparkles className="size-10 text-accent-foreground/60" />
                    ) : (
                      <Box className="size-10 text-accent-foreground/60" />
                    )}
                  </div>
                ) : (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="size-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <Badge
                    variant="outline"
                    className="border-white/15 bg-black/65 text-[11px] text-foreground backdrop-blur-md"
                  >
                    {PRODUCT_KIND_LABEL[product.kind]}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      product.status === "active"
                        ? "border-emerald-500/40 bg-emerald-950/70 text-[11px] text-emerald-300 backdrop-blur-md"
                        : "border-white/15 bg-black/65 text-[11px] text-muted-foreground backdrop-blur-md"
                    }
                  >
                    {PRODUCT_STATUS_LABEL[product.status]}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-foreground">{product.name}</h3>
                    {product.category === null ? null : (
                      <p className="mt-0.5 truncate font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                        {product.category}
                      </p>
                    )}
                  </div>
                  <Switch
                    aria-label={product.status === "active" ? "Inativar produto" : "Ativar produto"}
                    checked={product.status === "active"}
                    onCheckedChange={() => {
                      handleToggleStatus(product);
                    }}
                  />
                </div>

                {product.description === null ? null : (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>
                )}

                <div className="mt-auto flex items-center justify-between pt-5">
                  <span className="font-mono text-lg font-semibold neon-text">
                    {formatBRL(product.price_cents)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Link
                      to="/links"
                      search={{ product: product.id }}
                      title="Criar link de pagamento"
                      className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-accent-foreground"
                    >
                      <Link2 className="size-4" />
                    </Link>
                    <button
                      type="button"
                      title="Editar produto"
                      onClick={() => {
                        openEdit(product);
                      }}
                      className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Excluir produto"
                      onClick={() => {
                        setDeleting(product);
                      }}
                      className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            </TiltCard>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass max-h-[90vh] overflow-y-auto border-border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === null ? "Novo produto" : "Editar produto"}</DialogTitle>
            <DialogDescription>
              Preencha os dados do produto. Eles aparecerão na página de checkout.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <div>
              <Label>Imagem do produto</Label>
              <div className="mt-2 flex items-center gap-4">
                <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary">
                  {form.imageUrl === null ? (
                    <ImagePlus className="size-6 text-muted-foreground" />
                  ) : (
                    <>
                      <img src={form.imageUrl} alt="Prévia" className="size-full object-cover" />
                      <button
                        type="button"
                        aria-label="Remover imagem"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, imageUrl: null }));
                        }}
                        className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white hover:bg-black"
                      >
                        <X className="size-3" />
                      </button>
                    </>
                  )}
                </div>
                <div className="flex-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      void handleImageSelect(e);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      fileInputRef.current?.click();
                    }}
                    className="rounded-xl border border-input bg-secondary px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary/80 disabled:opacity-50"
                  >
                    {uploading ? "Enviando…" : form.imageUrl === null ? "Enviar imagem" : "Trocar imagem"}
                  </button>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">PNG, JPG ou WEBP até 5 MB.</p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-name">Nome *</Label>
              <Input
                id="prod-name"
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                }}
                placeholder="Ex: Curso Completo de Design 3D"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-price">Preço (R$) *</Label>
                <Input
                  id="prod-price"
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
                <Label htmlFor="prod-kind">Tipo *</Label>
                <select
                  id="prod-kind"
                  className={`${selectClass} h-10 w-full`}
                  value={form.kind}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      kind: e.target.value === "physical" ? "physical" : "digital",
                    }));
                  }}
                >
                  <option value="digital">Digital</option>
                  <option value="physical">Físico</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-category">Categoria</Label>
                <Input
                  id="prod-category"
                  maxLength={60}
                  value={form.category}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, category: e.target.value }));
                  }}
                  placeholder="Ex: Infoprodutos, Mentoria"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-status">Status</Label>
                <select
                  id="prod-status"
                  className={`${selectClass} h-10 w-full`}
                  value={form.status}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      status: e.target.value === "inactive" ? "inactive" : "active",
                    }));
                  }}
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">Descrição</Label>
              <Textarea
                id="prod-desc"
                rows={3}
                value={form.description}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, description: e.target.value }));
                }}
                placeholder="Descreva o que o comprador vai receber…"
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
                disabled={saving || uploading}
                className="btn-neon rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Salvando…" : editing === null ? "Criar produto" : "Salvar alterações"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
      >
        <AlertDialogContent className="glass border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting === null
                ? ""
                : `“${deleting.name}” será removido permanentemente. Produtos com links vinculados não podem ser excluídos — nesse caso, basta inativar.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
