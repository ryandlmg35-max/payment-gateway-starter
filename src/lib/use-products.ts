import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Product = Database["public"]["Tables"]["products"]["Row"];
export type ProductKind = Database["public"]["Enums"]["product_kind"];
export type ProductStatus = Database["public"]["Enums"]["product_status"];

export const PRODUCT_KIND_LABEL: Record<ProductKind, string> = {
  digital: "Digital",
  physical: "Físico",
};

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  active: "Ativo",
  inactive: "Inativo",
};

export interface ProductInput {
  name: string;
  description: string | null;
  image_url: string | null;
  price_cents: number;
  category: string | null;
  kind: ProductKind;
  status: ProductStatus;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadProductImage(
  file: File,
): Promise<{ url: string; error: null } | { url: null; error: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { url: null, error: "Formato inválido. Use PNG, JPG, WEBP ou GIF." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { url: null, error: "A imagem deve ter no máximo 5 MB." };
  }
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError !== null || authData.user === null) {
    return { url: null, error: "Sessão expirada. Entre novamente." };
  }
  const ext = file.name.split(".").pop()?.toLowerCase().replaceAll(/[^a-z0-9]/gu, "") ?? "png";
  const path = `${authData.user.id}/${crypto.randomUUID()}.${ext === "" ? "png" : ext}`;
  const { error: uploadError } = await supabase.storage.from("product-images").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError !== null) {
    return { url: null, error: "Não foi possível enviar a imagem." };
  }
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

export function useProducts(): UseQueryResult<Array<Product>> {
  return useQuery({
    queryKey: ["products"],
    queryFn: async (): Promise<Array<Product>> => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
  });
}

export function useCreateProduct(): UseMutationResult<Product, Error, ProductInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProductInput): Promise<Product> => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError !== null || authData.user === null) {
        throw new Error("Sessão expirada. Entre novamente.");
      }
      const { data, error } = await supabase
        .from("products")
        .insert({
          user_id: authData.user.id,
          name: input.name,
          description: input.description,
          image_url: input.image_url,
          price_cents: input.price_cents,
          category: input.category,
          kind: input.kind,
          status: input.status,
        })
        .select("*")
        .single();
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useUpdateProduct(): UseMutationResult<Product, Error, { id: string; input: Partial<ProductInput> }> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: Partial<ProductInput> }): Promise<Product> => {
      const { data, error } = await supabase
        .from("products")
        .update(input)
        .eq("id", id)
        .select("*")
        .single();
      if (error !== null) {
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({ queryKey: ["payment_links"] });
    },
  });
}

export function useDeleteProduct(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error !== null) {
        if (error.code === "23503") {
          throw new Error("Este produto possui links de pagamento vinculados. Inative-o em vez de excluir.");
        }
        throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
}
