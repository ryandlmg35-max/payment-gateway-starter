import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, Shield, UserCheck, Webhook } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccountMeta, requestMyKycReview } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: ConfiguracoesPage,
  head: () => ({
    meta: [
      { title: "Configurações — VEXLI" },
      { name: "description", content: "Perfil, verificação e integrações da conta." },
      { property: "og:title", content: "Configurações — VEXLI" },
      { property: "og:description", content: "Perfil, verificação e integrações da conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

interface ProfileData {
  id: string;
  email: string;
  displayName: string;
}

function ConfiguracoesPage(): ReactElement {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [requestingKyc, setRequestingKyc] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["my-profile"],
    queryFn: async (): Promise<ProfileData> => {
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user === null) {
        throw new Error("Sessão expirada.");
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", auth.user.id)
        .maybeSingle();

      return {
        id: auth.user.id,
        email: auth.user.email ?? "",
        displayName: profile?.display_name ?? "",
      };
    },
  });

  const metaQuery = useQuery({
    queryKey: ["account-meta"],
    queryFn: () => getMyAccountMeta(),
  });

  useEffect(() => {
    if (profileQuery.data !== undefined) {
      setDisplayName(profileQuery.data.displayName);
    }
  }, [profileQuery.data]);

  const updateProfile = useMutation({
    mutationFn: async (nextName: string): Promise<void> => {
      if (profileQuery.data === undefined) {
        throw new Error("Perfil não carregado.");
      }
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: nextName })
        .eq("id", profileQuery.data.id);
      if (error !== null) {
        throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-profile"] });
      toast.success("Perfil atualizado");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  function handleSave(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      toast.error("Informe um nome com ao menos 2 caracteres.");
      return;
    }
    updateProfile.mutate(trimmed);
  }

  const webhookUrl =
    typeof window === "undefined"
      ? "/api/webhooks/mercadopago"
      : `${window.location.origin}/api/webhooks/mercadopago`;

  async function handleCopyWebhook(): Promise<void> {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      toast.success("URL do webhook copiada");
      window.setTimeout(() => {
        setCopiedWebhook(false);
      }, 2000);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  }

  async function handleRequestKyc(): Promise<void> {
    setRequestingKyc(true);
    const res = await requestMyKycReview();
    setRequestingKyc(false);
    if (!res.ok) {
      toast.error(res.message ?? "Não foi possível solicitar verificação.");
      return;
    }
    toast.success("Verificação enviada para análise");
    await queryClient.invalidateQueries({ queryKey: ["account-meta"] });
  }

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Gerencie seu perfil de vendedor, verificação e status do provedor de pagamento."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass glass-lit rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
              <UserCheck className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Perfil do vendedor</h2>
              <p className="text-xs text-muted-foreground">Dados da sua conta VEXLI</p>
            </div>
          </div>

          {profileQuery.isLoading ? (
            <Skeleton className="mt-6 h-36 rounded-2xl" />
          ) : (
            <form onSubmit={handleSave} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-name">Nome de exibição</Label>
                <Input
                  id="cfg-name"
                  value={displayName}
                  maxLength={120}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                  }}
                  placeholder="Seu nome ou marca"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-email">E-mail</Label>
                <Input id="cfg-email" readOnly value={profileQuery.data?.email ?? ""} className="opacity-70" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-id">ID do vendedor</Label>
                <Input
                  id="cfg-id"
                  readOnly
                  value={profileQuery.data?.id ?? ""}
                  className="font-mono text-xs opacity-70"
                />
              </div>

              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="btn-neon rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                {updateProfile.isPending ? "Salvando…" : "Salvar perfil"}
              </button>
            </form>
          )}
        </section>

        <section className="glass glass-lit flex flex-col gap-5 rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
              <KeyRound className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Provedor de pagamento (PSP)</h2>
              <p className="text-xs text-muted-foreground">Integração Mercado Pago (sandbox / produção)</p>
            </div>
          </div>

          {metaQuery.isLoading ? (
            <Skeleton className="h-32 rounded-2xl" />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm">
                <span className="text-muted-foreground">Status da conta</span>
                <Badge variant="outline" className="border-primary/40 bg-accent/40 text-accent-foreground">
                  {metaQuery.data?.sellerStatus === "approved"
                    ? "Aprovado"
                    : metaQuery.data?.sellerStatus === "suspended"
                      ? "Suspenso"
                      : "Pendente"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Verificação KYC</span>
                  <p className="text-[11px] text-muted-foreground">
                    {metaQuery.data?.kycStatus === "verified"
                      ? "Identidade verificada"
                      : metaQuery.data?.kycStatus === "under_review"
                        ? "Em análise pela equipe"
                        : metaQuery.data?.kycStatus === "rejected"
                          ? "Recusada — solicite nova revisão"
                          : "Não iniciada"}
                  </p>
                </div>
                {metaQuery.data?.kycStatus === "verified" || metaQuery.data?.kycStatus === "under_review" ? (
                  <Badge
                    variant="outline"
                    className={
                      metaQuery.data.kycStatus === "verified"
                        ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-300"
                        : "border-sky-500/40 bg-sky-950/60 text-sky-300"
                    }
                  >
                    {metaQuery.data.kycStatus === "verified" ? "Verificado" : "Em análise"}
                  </Badge>
                ) : (
                  <button
                    type="button"
                    disabled={requestingKyc}
                    onClick={() => {
                      void handleRequestKyc();
                    }}
                    className="rounded-xl border border-primary/40 bg-accent/50 px-3 py-1.5 text-xs font-medium text-accent-foreground hover:bg-accent disabled:opacity-50"
                  >
                    {requestingKyc ? "Enviando…" : "Solicitar verificação"}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm">
                <span className="text-muted-foreground">MP_ACCESS_TOKEN</span>
                <Badge
                  variant="outline"
                  className={
                    metaQuery.data?.pspConfigured === true
                      ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-300"
                      : "border-amber-500/40 bg-amber-950/60 text-amber-300"
                  }
                >
                  {metaQuery.data?.pspConfigured === true ? "Configurado" : "Pendente"}
                </Badge>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm">
                <span className="text-muted-foreground">MP_WEBHOOK_SECRET</span>
                <Badge
                  variant="outline"
                  className={
                    metaQuery.data?.webhookConfigured === true
                      ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-300"
                      : "border-amber-500/40 bg-amber-950/60 text-amber-300"
                  }
                >
                  {metaQuery.data?.webhookConfigured === true ? "Configurado" : "Pendente"}
                </Badge>
              </div>

              <div className="space-y-1.5 pt-2">
                <Label className="inline-flex items-center gap-1.5">
                  <Webhook className="size-3.5 text-accent-foreground" /> URL do Webhook (Mercado Pago)
                </Label>
                <div className="flex gap-2">
                  <Input readOnly value={webhookUrl} className="font-mono text-xs" />
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyWebhook();
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-input bg-secondary px-3 text-xs font-medium text-foreground hover:border-primary/50"
                  >
                    {copiedWebhook ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                    {copiedWebhook ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Cadastre essa URL em Webhooks no painel de desenvolvedores do Mercado Pago para receber confirmações assinadas de pagamento.
                </p>
              </div>
            </div>
          )}

          {metaQuery.data?.isAdmin === true ? (
            <div className="mt-auto rounded-2xl border border-primary/30 bg-accent/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="size-5 text-accent-foreground" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Acesso administrativo</p>
                    <p className="text-xs text-muted-foreground">Sua conta possui permissão de administrador.</p>
                  </div>
                </div>
                <Link to="/admin" className="btn-neon rounded-xl px-4 py-2 text-xs font-semibold">
                  Abrir Admin
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
