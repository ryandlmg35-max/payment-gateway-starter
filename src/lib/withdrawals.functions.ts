import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface PublicFeesResponse {
  pix_percent: number;
  pix_fixed_cents: number;
  card_percent: number;
  card_fixed_cents: number;
  release_days_pix: number;
  release_days_card: number;
  withdrawal_fee_cents: number;
}

// Lê apenas a chave pública "fees" no servidor para que platform_settings não precise ser legível pelo cliente.
export const getPublicPlatformFees = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<PublicFeesResponse> => {
    const { getPlatformFeesServer } = await import("@/lib/ledger.server");
    return getPlatformFeesServer();
  });

const requestWithdrawalSchema = z.object({
  payoutKeyId: z.uuid(),
  amountCents: z.number().int().positive(),
});

export type RequestWithdrawalOutcome =
  | { ok: true; withdrawalId: string }
  | { ok: false; message: string };

export const requestPixWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(requestWithdrawalSchema)
  .handler(async ({ context, data }): Promise<RequestWithdrawalOutcome> => {
    const [{ supabaseAdmin }, { ensureUserProfile, getPlatformFeesServer, requestWithdrawalInLedger }] =
      await Promise.all([
        import("@/integrations/supabase/client.server"),
        import("@/lib/ledger.server"),
      ]);

    await ensureUserProfile(context.userId);

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("seller_status")
      .eq("id", context.userId)
      .maybeSingle();

    if (profile?.seller_status === "suspended") {
      return { ok: false, message: "Sua conta está suspensa e não pode solicitar saques." };
    }

    const { data: key } = await supabaseAdmin
      .from("payout_keys")
      .select("id, user_id")
      .eq("id", data.payoutKeyId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (key === null) {
      return { ok: false, message: "Chave Pix não encontrada." };
    }

    const fees = await getPlatformFeesServer();
    if (data.amountCents <= fees.withdrawal_fee_cents) {
      return { ok: false, message: "O valor do saque deve ser maior que a taxa de saque." };
    }

    const withdrawalId = crypto.randomUUID();

    try {
      await requestWithdrawalInLedger({
        sellerId: context.userId,
        withdrawalId,
        amountCents: data.amountCents,
      });
    } catch {
      return { ok: false, message: "Saldo disponível insuficiente para este valor." };
    }

    const expectedAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { error: insertError } = await supabaseAdmin.from("withdrawals").insert({
      id: withdrawalId,
      user_id: context.userId,
      payout_key_id: key.id,
      amount_cents: data.amountCents,
      fee_cents: fees.withdrawal_fee_cents,
      status: "requested",
      expected_at: expectedAt,
    });

    if (insertError !== null) {
      return { ok: false, message: "Erro ao registrar a solicitação de saque." };
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      action: "withdrawal.requested",
      target_type: "withdrawal",
      target_id: withdrawalId,
      meta: {
        amount_cents: data.amountCents,
        fee_cents: fees.withdrawal_fee_cents,
      },
    });

    return { ok: true, withdrawalId };
  });
