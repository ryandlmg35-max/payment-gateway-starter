import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

export type LedgerAccountKind = Database["public"]["Enums"]["ledger_account_kind"];

export interface LedgerLeg {
  account_id: string;
  amount_cents: number;
}

export const platformFeesSchema = z.object({
  pix_percent: z.number().min(0).max(50).default(0),
  pix_fixed_cents: z.number().int().min(0).default(0),
  card_percent: z.number().min(0).max(50).default(0),
  card_fixed_cents: z.number().int().min(0).default(0),
  release_days_pix: z.number().int().min(0).max(90).default(1),
  release_days_card: z.number().int().min(0).max(90).default(30),
  withdrawal_fee_cents: z.number().int().min(0).default(0),
});

export type PlatformFees = z.infer<typeof platformFeesSchema>;

export const DEFAULT_FEES: PlatformFees = {
  pix_percent: 0,
  pix_fixed_cents: 0,
  card_percent: 0,
  card_fixed_cents: 0,
  release_days_pix: 1,
  release_days_card: 30,
  withdrawal_fee_cents: 0,
};

export async function getPlatformFeesServer(): Promise<PlatformFees> {
  const { data } = await supabaseAdmin
    .from("platform_settings")
    .select("value")
    .eq("key", "fees")
    .maybeSingle();

  if (data === null) {
    return DEFAULT_FEES;
  }
  const parsed = platformFeesSchema.safeParse(data.value);
  return parsed.success ? parsed.data : DEFAULT_FEES;
}

export function calculatePixFeeCents(grossCents: number, fees: PlatformFees): number {
  const pct = Math.round((grossCents * fees.pix_percent) / 100);
  const total = pct + fees.pix_fixed_cents;
  return Math.max(0, Math.min(total, grossCents - 1));
}

export async function ensureUserProfile(userId: string, fallbackName?: string | null): Promise<void> {
  const { data: existing } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (existing !== null) {
    return;
  }
  await supabaseAdmin.from("profiles").insert({
    id: userId,
    display_name: fallbackName ?? null,
  });
}

export async function getOrCreateLedgerAccount(
  kind: LedgerAccountKind,
  ownerId: string | null = null,
): Promise<string> {
  const query = supabaseAdmin.from("ledger_accounts").select("id").eq("kind", kind);
  const { data: existing } =
    ownerId === null ? await query.is("owner_id", null).maybeSingle() : await query.eq("owner_id", ownerId).maybeSingle();

  if (existing !== null) {
    return existing.id;
  }

  const { data: created, error } = await supabaseAdmin
    .from("ledger_accounts")
    .insert({ kind, owner_id: ownerId, currency: "BRL" })
    .select("id")
    .single();

  if (error !== null) {
    // Corrida de criação concorrente: busca novamente
    const retry = supabaseAdmin.from("ledger_accounts").select("id").eq("kind", kind);
    const { data: found } =
      ownerId === null
        ? await retry.is("owner_id", null).single()
        : await retry.eq("owner_id", ownerId).single();
    if (found === null) {
      throw new Error(error.message);
    }
    return found.id;
  }
  return created.id;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function postLedgerTransaction({
  idempotencyKey,
  kind,
  reference,
  legs,
}: {
  idempotencyKey: string;
  kind: string;
  reference: string;
  legs: Array<LedgerLeg>;
}): Promise<string> {
  const sorted = legs.toSorted((a, b) => a.account_id.localeCompare(b.account_id));
  const payloadHash = await sha256Hex(JSON.stringify({ kind, reference, legs: sorted }));

  const { data, error } = await supabaseAdmin.rpc("post_ledger_transaction", {
    p_key: idempotencyKey,
    p_kind: kind,
    p_reference: reference,
    p_payload_hash: payloadHash,
    p_legs: legs.map((l) => ({ account_id: l.account_id, amount_cents: l.amount_cents })),
  });

  if (error !== null) {
    throw new Error(error.message);
  }
  return data;
}

export async function recordSaleInLedger({
  sellerId,
  paymentId,
  grossCents,
  feeCents,
}: {
  sellerId: string;
  paymentId: string;
  grossCents: number;
  feeCents: number;
}): Promise<string> {
  const [receivableId, pendingId, revenueId] = await Promise.all([
    getOrCreateLedgerAccount("psp_receivable", null),
    getOrCreateLedgerAccount("seller_pending", sellerId),
    getOrCreateLedgerAccount("platform_revenue", null),
  ]);

  const legs: Array<LedgerLeg> = [
    { account_id: receivableId, amount_cents: -grossCents },
    { account_id: pendingId, amount_cents: grossCents - feeCents },
  ];
  if (feeCents > 0) {
    legs.push({ account_id: revenueId, amount_cents: feeCents });
  }

  return postLedgerTransaction({
    idempotencyKey: `sale:${paymentId}`,
    kind: "sale",
    reference: paymentId,
    legs,
  });
}

export async function requestWithdrawalInLedger({
  sellerId,
  withdrawalId,
  amountCents,
}: {
  sellerId: string;
  withdrawalId: string;
  amountCents: number;
}): Promise<string> {
  const [availableId, holdId] = await Promise.all([
    getOrCreateLedgerAccount("seller_available", sellerId),
    getOrCreateLedgerAccount("withdrawal_hold", null),
  ]);

  return postLedgerTransaction({
    idempotencyKey: `withdraw:${withdrawalId}`,
    kind: "withdrawal_request",
    reference: withdrawalId,
    legs: [
      { account_id: availableId, amount_cents: -amountCents },
      { account_id: holdId, amount_cents: amountCents },
    ],
  });
}

export async function settleWithdrawalInLedger({
  withdrawalId,
  amountCents,
}: {
  withdrawalId: string;
  amountCents: number;
}): Promise<string> {
  const [holdId, payoutId] = await Promise.all([
    getOrCreateLedgerAccount("withdrawal_hold", null),
    getOrCreateLedgerAccount("psp_payout", null),
  ]);

  return postLedgerTransaction({
    idempotencyKey: `withdraw-paid:${withdrawalId}`,
    kind: "withdrawal_paid",
    reference: withdrawalId,
    legs: [
      { account_id: holdId, amount_cents: -amountCents },
      { account_id: payoutId, amount_cents: amountCents },
    ],
  });
}

export async function rejectWithdrawalInLedger({
  sellerId,
  withdrawalId,
  amountCents,
}: {
  sellerId: string;
  withdrawalId: string;
  amountCents: number;
}): Promise<string> {
  const [holdId, availableId] = await Promise.all([
    getOrCreateLedgerAccount("withdrawal_hold", null),
    getOrCreateLedgerAccount("seller_available", sellerId),
  ]);

  return postLedgerTransaction({
    idempotencyKey: `withdraw-rejected:${withdrawalId}`,
    kind: "withdrawal_rejected",
    reference: withdrawalId,
    legs: [
      { account_id: holdId, amount_cents: -amountCents },
      { account_id: availableId, amount_cents: amountCents },
    ],
  });
}

export async function releasePendingInLedger({
  sellerId,
  paymentId,
  amountCents,
}: {
  sellerId: string;
  paymentId: string;
  amountCents: number;
}): Promise<string> {
  const [pendingId, availableId] = await Promise.all([
    getOrCreateLedgerAccount("seller_pending", sellerId),
    getOrCreateLedgerAccount("seller_available", sellerId),
  ]);

  return postLedgerTransaction({
    idempotencyKey: `release:${paymentId}`,
    kind: "release",
    reference: paymentId,
    legs: [
      { account_id: pendingId, amount_cents: -amountCents },
      { account_id: availableId, amount_cents: amountCents },
    ],
  });
}

export async function refundSaleInLedger({
  sellerId,
  paymentId,
  grossCents,
  feeCents,
  fromAvailable,
}: {
  sellerId: string;
  paymentId: string;
  grossCents: number;
  feeCents: number;
  fromAvailable: boolean;
}): Promise<string> {
  const [receivableId, sourceId, revenueId] = await Promise.all([
    getOrCreateLedgerAccount("psp_receivable", null),
    getOrCreateLedgerAccount(fromAvailable ? "seller_available" : "seller_pending", sellerId),
    getOrCreateLedgerAccount("platform_revenue", null),
  ]);

  const netCents = grossCents - feeCents;
  const legs: Array<LedgerLeg> = [
    { account_id: receivableId, amount_cents: grossCents },
    { account_id: sourceId, amount_cents: -netCents },
  ];
  if (feeCents > 0) {
    legs.push({ account_id: revenueId, amount_cents: -feeCents });
  }

  return postLedgerTransaction({
    idempotencyKey: `refund:${paymentId}`,
    kind: "refund",
    reference: paymentId,
    legs,
  });
}
