import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export interface SellerBalances {
  pendingCents: number;
  availableCents: number;
}

const balancesSchema = z.object({
  pending_cents: z.coerce.number().int().default(0),
  available_cents: z.coerce.number().int().default(0),
});

export function useMyBalances(): UseQueryResult<SellerBalances> {
  return useQuery({
    queryKey: ["my-balances"],
    queryFn: async (): Promise<SellerBalances> => {
      const { data, error } = await supabase.rpc("get_my_balances");
      if (error !== null) {
        throw new Error(error.message);
      }
      const parsed = balancesSchema.safeParse(data);
      if (!parsed.success) {
        return { pendingCents: 0, availableCents: 0 };
      }
      return {
        pendingCents: parsed.data.pending_cents,
        availableCents: parsed.data.available_cents,
      };
    },
  });
}

export interface LedgerEntryRow {
  id: number;
  transaction_id: string;
  account_id: string;
  amount_cents: number;
  created_at: string;
  account: {
    kind: Database["public"]["Enums"]["ledger_account_kind"];
    currency: string;
  } | null;
}

export const ACCOUNT_KIND_LABEL: Record<Database["public"]["Enums"]["ledger_account_kind"], string> = {
  seller_available: "Saldo disponível",
  seller_pending: "Saldo pendente",
  platform_revenue: "Receita plataforma",
  psp_receivable: "Recebível PSP",
  withdrawal_hold: "Saque retido",
  psp_payout: "Repasse PSP",
};

export function useLedgerEntries(): UseQueryResult<Array<LedgerEntryRow>> {
  return useQuery({
    queryKey: ["ledger-entries"],
    queryFn: async (): Promise<Array<LedgerEntryRow>> => {
      const { data, error } = await supabase
        .from("ledger_entries")
        .select("id, transaction_id, account_id, amount_cents, created_at, account:ledger_accounts(kind, currency)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}

const feesSchema = z.object({
  pix_percent: z.number().default(0),
  pix_fixed_cents: z.number().int().default(0),
  card_percent: z.number().default(0),
  card_fixed_cents: z.number().int().default(0),
  release_days_pix: z.number().int().default(1),
  release_days_card: z.number().int().default(30),
  withdrawal_fee_cents: z.number().int().default(0),
});

export type PublicPlatformFees = z.infer<typeof feesSchema>;

export function usePlatformFees(): UseQueryResult<PublicPlatformFees> {
  return useQuery({
    queryKey: ["platform-fees"],
    queryFn: async (): Promise<PublicPlatformFees> => {
      const { data, error } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "fees")
        .maybeSingle();
      if (error !== null || data === null) {
        return feesSchema.parse({});
      }
      const parsed = feesSchema.safeParse(data.value);
      return parsed.success ? parsed.data : feesSchema.parse({});
    },
  });
}
