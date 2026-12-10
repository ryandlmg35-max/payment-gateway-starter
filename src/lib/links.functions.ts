import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const STANDALONE_FIXED_CATEGORY = "__vexli_fixed__";
export const STANDALONE_DYNAMIC_CATEGORY = "__vexli_open__";

export interface PublicApiKeySummary {
  id: string;
  label: string;
  prefix: string;
  active: boolean;
  createdAt: string;
}

const standaloneLinkSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  slug: z.string().regex(/^[a-z0-9-]{6,40}$/u),
  mode: z.enum(["fixed", "dynamic"]),
  priceCents: z.number().int().positive(),
  active: z.boolean(),
});

export type CreateStandaloneOutcome =
  | { ok: true; linkId: string; slug: string }
  | { ok: false; message: string };

export const createStandalonePaymentLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(standaloneLinkSchema)
  .handler(async ({ context, data }): Promise<CreateStandaloneOutcome> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const category =
      data.mode === "dynamic" ? STANDALONE_DYNAMIC_CATEGORY : STANDALONE_FIXED_CATEGORY;

    const trimmedDesc = data.description?.trim() ?? "";
    const { data: product, error: prodErr } = await supabaseAdmin
      .from("products")
      .insert({
        user_id: context.userId,
        name: data.title.trim(),
        description: trimmedDesc === "" ? null : trimmedDesc,
        price_cents: data.priceCents,
        category,
        kind: "digital",
        status: "active",
      })
      .select("id")
      .single();

    if (prodErr !== null) {
      return { ok: false, message: "Não foi possível preparar o link de pagamento." };
    }

    const { data: link, error: linkErr } = await supabaseAdmin
      .from("payment_links")
      .insert({
        user_id: context.userId,
        product_id: product.id,
        slug: data.slug,
        price_cents: data.priceCents,
        active: data.active,
      })
      .select("id, slug")
      .single();

    if (linkErr !== null) {
      await supabaseAdmin.from("products").delete().eq("id", product.id);
      if (linkErr.code === "23505") {
        return { ok: false, message: "Este código de link já está em uso. Escolha outro." };
      }
      return { ok: false, message: linkErr.message };
    }

    return { ok: true, linkId: link.id, slug: link.slug };
  });

export const listMyApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Array<PublicApiKeySummary>> => {
    const { listUserApiKeys } = await import("@/lib/apikeys.server");
    const list = await listUserApiKeys(context.userId);
    return list.map((k) => ({
      id: k.id,
      label: k.label,
      prefix: k.prefix,
      active: k.active,
      createdAt: k.createdAt,
    }));
  });

const createKeySchema = z.object({
  label: z.string().min(2).max(60),
});

export const createMyApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(createKeySchema)
  .handler(async ({ context, data }): Promise<{ rawKey: string; item: PublicApiKeySummary }> => {
    const { createUserApiKey } = await import("@/lib/apikeys.server");
    const { rawKey, meta } = await createUserApiKey(context.userId, data.label);
    return {
      rawKey,
      item: {
        id: meta.id,
        label: meta.label,
        prefix: meta.prefix,
        active: meta.active,
        createdAt: meta.createdAt,
      },
    };
  });

const revokeKeySchema = z.object({
  keyId: z.uuid(),
});

export const revokeMyApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(revokeKeySchema)
  .handler(async ({ context, data }): Promise<{ ok: boolean }> => {
    const { revokeUserApiKey } = await import("@/lib/apikeys.server");
    const ok = await revokeUserApiKey(context.userId, data.keyId);
    return { ok };
  });
