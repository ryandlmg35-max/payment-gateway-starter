import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type PixKeyType = Database["public"]["Enums"]["pix_key_type"];
export type PayoutKeyRow = Database["public"]["Tables"]["payout_keys"]["Row"];
export type WithdrawalStatus = Database["public"]["Enums"]["withdrawal_status"];

export type WithdrawalRow = Database["public"]["Tables"]["withdrawals"]["Row"];

export interface WithdrawalWithKey extends WithdrawalRow {
  payout_key: {
    key_type: PixKeyType;
    key_value: string;
  } | null;
}

export const PIX_KEY_TYPE_LABEL: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  phone: "Telefone",
  random: "Chave aleatória",
};

export const WITHDRAWAL_STATUS_LABEL: Record<WithdrawalStatus, string> = {
  requested: "Solicitado",
  processing: "Processando",
  paid: "Pago",
  rejected: "Recusado",
};

export function usePayoutKeys(): UseQueryResult<Array<PayoutKeyRow>> {
  return useQuery({
    queryKey: ["payout-keys"],
    queryFn: async (): Promise<Array<PayoutKeyRow>> => {
      const { data, error } = await supabase
        .from("payout_keys")
        .select("*")
        .order("created_at", { ascending: false });
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}

export function useCreatePayoutKey(): UseMutationResult<
  PayoutKeyRow,
  Error,
  { keyType: PixKeyType; keyValue: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ keyType, keyValue }: { keyType: PixKeyType; keyValue: string }): Promise<PayoutKeyRow> => {
      const { data: auth, error: authErr } = await supabase.auth.getUser();
      if (authErr !== null || auth.user === null) {
        throw new Error("Sessão expirada.");
      }
      const { data, error } = await supabase
        .from("payout_keys")
        .insert({
          user_id: auth.user.id,
          key_type: keyType,
          key_value: keyValue.trim(),
        })
        .select("*")
        .single();
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["payout-keys"] });
    },
  });
}

export function useWithdrawals(): UseQueryResult<Array<WithdrawalWithKey>> {
  return useQuery({
    queryKey: ["withdrawals"],
    queryFn: async (): Promise<Array<WithdrawalWithKey>> => {
      const { data, error } = await supabase
        .from("withdrawals")
        .select("*, payout_key:payout_keys(key_type, key_value)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}
