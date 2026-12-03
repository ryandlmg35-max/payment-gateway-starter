import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export interface AccountMeta {
  userId: string;
  isAdmin: boolean;
  pspProvider: string;
  pspConfigured: boolean;
  webhookConfigured: boolean;
}

export const getMyAccountMeta = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountMeta> => {
    const [{ supabaseAdmin }, { getDefaultPSP, getMercadoPagoWebhookSecret }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/psp/mercadopago.server"),
    ]);

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    const psp = getDefaultPSP();
    return {
      userId: context.userId,
      isAdmin: isAdmin === true,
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
      };
      sellers: Array<Database["public"]["Tables"]["profiles"]["Row"]>;
      recentTransactions: Array<Database["public"]["Tables"]["transactions"]["Row"]>;
      recentProducts: Array<Database["public"]["Tables"]["products"]["Row"]>;
    };

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverviewResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (isAdmin !== true) {
      return { authorized: false };
    }

    const [sellersRes, productsRes, linksRes, txRes] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("products").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("payment_links").select("id"),
      supabaseAdmin.from("transactions").select("*").order("created_at", { ascending: false }).limit(200),
    ]);

    const sellers = sellersRes.data ?? [];
    const products = productsRes.data ?? [];
    const links = linksRes.data ?? [];
    const transactions = txRes.data ?? [];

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

    return {
      authorized: true,
      metrics: {
        sellersCount: sellers.length,
        productsCount: products.length,
        linksCount: links.length,
        paidVolumeCents,
        pendingVolumeCents,
        paidTransactionsCount,
      },
      sellers,
      recentTransactions: transactions.slice(0, 50),
      recentProducts: products.slice(0, 50),
    };
  });
