import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type PaymentLinkRow = Database["public"]["Tables"]["payment_links"]["Row"];

export interface PaymentLinkWithProduct extends PaymentLinkRow {
  product: {
    id: string;
    name: string;
    image_url: string | null;
    status: Database["public"]["Enums"]["product_status"];
    category: string | null;
  } | null;
}

export interface PaymentLinkInput {
  product_id: string;
  slug: string;
  price_cents: number;
  active: boolean;
}

export function usePaymentLinks(): UseQueryResult<Array<PaymentLinkWithProduct>> {
  return useQuery({
    queryKey: ["payment_links"],
    queryFn: async (): Promise<Array<PaymentLinkWithProduct>> => {
      const { data, error } = await supabase
        .from("payment_links")
        .select("*, product:products(id, name, image_url, status, category)")
        .order("created_at", { ascending: false });
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}

// Importante: nunca enviar sales_count no insert/update (coluna bloqueada para o cliente).
export function useCreatePaymentLink(): UseMutationResult<PaymentLinkRow, Error, PaymentLinkInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PaymentLinkInput): Promise<PaymentLinkRow> => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError !== null || authData.user === null) {
        throw new Error("Sessão expirada. Entre novamente.");
      }
      const { data, error } = await supabase
        .from("payment_links")
        .insert({
          user_id: authData.user.id,
          product_id: input.product_id,
          slug: input.slug,
          price_cents: input.price_cents,
          active: input.active,
        })
        .select("*")
        .single();
      if (error !== null) {
        if (error.code === "23505") {
          throw new Error("Este código de link já está em uso. Escolha outro.");
        }
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["payment_links"] });
    },
  });
}

export function useUpdatePaymentLink(): UseMutationResult<
  PaymentLinkRow,
  Error,
  { id: string; input: Partial<PaymentLinkInput> }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string;
      input: Partial<PaymentLinkInput>;
    }): Promise<PaymentLinkRow> => {
      const payload: Partial<PaymentLinkInput> = {};
      if (input.product_id !== undefined) {
        payload.product_id = input.product_id;
      }
      if (input.slug !== undefined) {
        payload.slug = input.slug;
      }
      if (input.price_cents !== undefined) {
        payload.price_cents = input.price_cents;
      }
      if (input.active !== undefined) {
        payload.active = input.active;
      }
      const { data, error } = await supabase
        .from("payment_links")
        .update(payload)
        .eq("id", id)
        .select("*")
        .single();
      if (error !== null) {
        if (error.code === "23505") {
          throw new Error("Este código de link já está em uso. Escolha outro.");
        }
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["payment_links"] });
    },
  });
}
