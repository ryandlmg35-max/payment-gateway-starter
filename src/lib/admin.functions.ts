import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export interface AccountMeta {
  userId: string;
  isAdmin: boolean;
  sellerStatus: Database["public"]["Enums"]["seller_status"];
  kycStatus: string;
  pspProvider: string;
  pspConfigured: boolean;
  webhookConfigured: boolean;
}

export interface AdminFees {
  pix_percent: number;
  pix_fixed_cents: number;
  card_percent: number;
  card_fixed_cents: number;
  release_days_pix: number;
  release_days_card: number;
  withdrawal_fee_cents: number;
}

export const getMyAccountMeta = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountMeta> => {
    const [{ supabaseAdmin }, { getDefaultPSP, getMercadoPagoWebhookSecret }, { ensureUserProfile }] =
      await Promise.all([
        import("@/integrations/supabase/client.server"),
        import("@/lib/psp/mercadopago.server"),
        import("@/lib/ledger.server"),
      ]);

    // Garante que o perfil existe mesmo que o trigger de criação automática esteja desativado.
    await ensureUserProfile(context.userId);

    const [roleRes, profileRes] = await Promise.all([
      supabaseAdmin.rpc("has_role", {
        _user_id: context.userId,
        _role: "admin",
      }),
      supabaseAdmin
        .from("profiles")
        .select("seller_status, kyc_status")
        .eq("id", context.userId)
        .maybeSingle(),
    ]);

    const psp = getDefaultPSP();
    return {
      userId: context.userId,
      isAdmin: roleRes.data === true,
      sellerStatus: profileRes.data?.seller_status ?? "pending",
      kycStatus: profileRes.data?.kyc_status ?? "not_started",
      pspProvider: psp.providerName,
      pspConfigured: psp.isConfigured(),
      webhookConfigured: getMercadoPagoWebhookSecret() !== null,
    };
  });

export type AdminOverviewResult =
  | { authorized: false }
  | {
      authorized: true;
      metrics: {
        sellersCount: number;
        productsCount: number;
        linksCount: number;
        paidVolumeCents: number;
        pendingVolumeCents: number;
        paidTransactionsCount: number;
        pendingWithdrawalsCount: number;
      };
      fees: AdminFees;
      sellers: Array<Database["public"]["Tables"]["profiles"]["Row"]>;
      recentTransactions: Array<Database["public"]["Tables"]["transactions"]["Row"]>;
      recentProducts: Array<Database["public"]["Tables"]["products"]["Row"]>;
      withdrawals: Array<Database["public"]["Tables"]["withdrawals"]["Row"]>;
      auditLogs: Array<Database["public"]["Tables"]["audit_logs"]["Row"]>;
      suspiciousEvents: Array<Database["public"]["Tables"]["suspicious_events"]["Row"]>;
    };

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverviewResult> => {
    const [{ supabaseAdmin }, { getPlatformFeesServer }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/ledger.server"),
    ]);

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (isAdmin !== true) {
      return { authorized: false };
    }

    const [sellersRes, productsRes, linksRes, txRes, wdRes, auditRes, suspRes, fees] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("products").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("payment_links").select("id"),
      supabaseAdmin.from("transactions").select("*").order("created_at", { ascending: false }).limit(200),
      supabaseAdmin.from("withdrawals").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("suspicious_events").select("*").order("created_at", { ascending: false }).limit(100),
      getPlatformFeesServer(),
    ]);

    const sellers = sellersRes.data ?? [];
    const products = productsRes.data ?? [];
    const links = linksRes.data ?? [];
    const transactions = txRes.data ?? [];
    const withdrawals = wdRes.data ?? [];

    let paidVolumeCents = 0;
    let pendingVolumeCents = 0;
    let paidTransactionsCount = 0;
    for (const tx of transactions) {
      if (tx.status === "paid") {
        paidVolumeCents += tx.amount_cents;
        paidTransactionsCount += 1;
      } else if (tx.status === "pending") {
        pendingVolumeCents += tx.amount_cents;
      }
    }

    const pendingWithdrawalsCount = withdrawals.filter(
      (w) => w.status === "requested" || w.status === "processing",
    ).length;

    return {
      authorized: true,
      metrics: {
        sellersCount: sellers.length,
        productsCount: products.length,
        linksCount: links.length,
        paidVolumeCents,
        pendingVolumeCents,
        paidTransactionsCount,
        pendingWithdrawalsCount,
      },
      fees,
      sellers,
      recentTransactions: transactions.slice(0, 50),
      recentProducts: products.slice(0, 50),
      withdrawals,
      auditLogs: auditRes.data ?? [],
      suspiciousEvents: suspRes.data ?? [],
    };
  });

const setSellerStatusSchema = z.object({
  sellerId: z.uuid(),
  status: z.enum(["pending", "approved", "suspended"]),
});

export const adminSetSellerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(setSellerStatusSchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return { ok: false, message: "Acesso negado." };
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ seller_status: data.status })
      .eq("id", data.sellerId);

    if (error !== null) {
      return { ok: false, message: error.message };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "admin.seller_status_changed",
      target_type: "profile",
      target_id: data.sellerId,
      meta: { seller_status: data.status },
    });

    return { ok: true };
  });

const processWithdrawalSchema = z.object({
  withdrawalId: z.uuid(),
  status: z.enum(["processing", "paid", "rejected"]),
  reason: z.string().max(240).optional(),
});

export const adminProcessWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(processWithdrawalSchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean; message?: string }> => {
    const [{ supabaseAdmin }, { rejectWithdrawalInLedger, settleWithdrawalInLedger }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/ledger.server"),
    ]);

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return { ok: false, message: "Acesso negado." };
    }

    const { data: wd } = await supabaseAdmin
      .from("withdrawals")
      .select("id, user_id, amount_cents, status")
      .eq("id", data.withdrawalId)
      .maybeSingle();

    if (wd === null) {
      return { ok: false, message: "Saque não encontrado." };
    }
    if (wd.status === "paid" || wd.status === "rejected") {
      return { ok: false, message: "Este saque já foi finalizado." };
    }

    if (data.status === "paid") {
      await settleWithdrawalInLedger({ withdrawalId: wd.id, amountCents: wd.amount_cents });
    } else if (data.status === "rejected") {
      await rejectWithdrawalInLedger({
        sellerId: wd.user_id,
        withdrawalId: wd.id,
        amountCents: wd.amount_cents,
      });
    }

    const { error } = await supabaseAdmin
      .from("withdrawals")
      .update({
        status: data.status,
        rejected_reason: data.status === "rejected" ? (data.reason ?? "Recusado pelo administrador") : null,
      })
      .eq("id", wd.id);

    if (error !== null) {
      return { ok: false, message: error.message };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: `admin.withdrawal_${data.status}`,
      target_type: "withdrawal",
      target_id: wd.id,
      meta: {
        amount_cents: wd.amount_cents,
        reason: data.reason ?? null,
      },
    });

    return { ok: true };
  });

const updateFeesSchema = z.object({
  pix_percent: z.number().min(0).max(50),
  pix_fixed_cents: z.number().int().min(0),
  card_percent: z.number().min(0).max(50),
  card_fixed_cents: z.number().int().min(0),
  release_days_pix: z.number().int().min(0).max(90),
  release_days_card: z.number().int().min(0).max(90),
  withdrawal_fee_cents: z.number().int().min(0),
});

export const adminUpdateFees = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(updateFeesSchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return { ok: false, message: "Acesso negado." };
    }

    const { error } = await supabaseAdmin
      .from("platform_settings")
      .upsert({
        key: "fees",
        value: data,
        updated_by: context.userId,
      });

    if (error !== null) {
      return { ok: false, message: error.message };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "admin.fees_updated",
      target_type: "platform_settings",
      target_id: "fees",
      meta: data,
    });

    return { ok: true };
  });

const releaseTxSchema = z.object({
  transactionId: z.uuid(),
});

const jsonObjectSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]));

const txMetaReleaseSchema = z.object({
  fee_cents: z.number().int().optional(),
  net_cents: z.number().int().optional(),
  released_at: z.string().optional(),
});

export const adminReleaseTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(releaseTxSchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean; message?: string }> => {
    const [{ supabaseAdmin }, { releasePendingInLedger }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/ledger.server"),
    ]);

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return { ok: false, message: "Acesso negado." };
    }

    const { data: tx } = await supabaseAdmin
      .from("transactions")
      .select("id, user_id, amount_cents, status, metadata")
      .eq("id", data.transactionId)
      .maybeSingle();

    if (tx === null || tx.status !== "paid") {
      return { ok: false, message: "Somente vendas pagas podem ter saldo liberado." };
    }

    const parsed = txMetaReleaseSchema.safeParse(tx.metadata);
    const meta = parsed.success ? parsed.data : {};
    if (meta.released_at !== undefined) {
      return { ok: false, message: "O saldo desta transação já foi liberado." };
    }

    const netCents = meta.net_cents ?? tx.amount_cents - (meta.fee_cents ?? 0);
    if (netCents <= 0) {
      return { ok: false, message: "Valor líquido inválido para liberação." };
    }

    try {
      await releasePendingInLedger({
        sellerId: tx.user_id,
        paymentId: tx.id,
        amountCents: netCents,
      });
    } catch {
      return { ok: false, message: "Saldo pendente insuficiente no ledger para liberar esta venda." };
    }

    const baseMeta = jsonObjectSchema.safeParse(tx.metadata);
    const nextMeta = baseMeta.success
      ? { ...baseMeta.data, released_at: new Date().toISOString() }
      : { released_at: new Date().toISOString() };

    await supabaseAdmin
      .from("transactions")
      .update({ metadata: nextMeta })
      .eq("id", tx.id);

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "admin.balance_released",
      target_type: "transaction",
      target_id: tx.id,
      meta: { seller_id: tx.user_id, amount_cents: netCents },
    });

    return { ok: true };
  });

export const requestMyKycReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; message?: string }> => {
    const [{ supabaseAdmin }, { ensureUserProfile }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/ledger.server"),
    ]);

    await ensureUserProfile(context.userId);
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("kyc_status")
      .eq("id", context.userId)
      .maybeSingle();

    if (profile?.kyc_status === "verified") {
      return { ok: false, message: "Sua identidade já está verificada." };
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ kyc_status: "under_review" })
      .eq("id", context.userId);

    if (error !== null) {
      return { ok: false, message: error.message };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "seller.kyc_requested",
      target_type: "profile",
      target_id: context.userId,
      meta: { kyc_status: "under_review" },
    });

    return { ok: true };
  });

const setKycSchema = z.object({
  sellerId: z.uuid(),
  kycStatus: z.enum(["verified", "rejected"]),
});

export const adminSetKycStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(setKycSchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return { ok: false, message: "Acesso negado." };
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ kyc_status: data.kycStatus })
      .eq("id", data.sellerId);

    if (error !== null) {
      return { ok: false, message: error.message };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "admin.kyc_status_changed",
      target_type: "profile",
      target_id: data.sellerId,
      meta: { kyc_status: data.kycStatus },
    });

    return { ok: true };
  });
