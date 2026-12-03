import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Transaction = Database["public"]["Tables"]["transactions"]["Row"];
export type TransactionStatus = Database["public"]["Enums"]["transaction_status"];

export const STATUS_LABEL: Record<TransactionStatus, string> = {
  pending: "Pendente",
  paid: "Pago",
  failed: "Recusado",
  refunded: "Estornado",
  canceled: "Cancelado",
};

// O isolamento entre vendedores é garantido pela RLS do banco, não pelo cliente.
export function useTransactions(): UseQueryResult<Array<Transaction>> {
  return useQuery({
    queryKey: ["transactions"],
    queryFn: async (): Promise<Array<Transaction>> => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}
