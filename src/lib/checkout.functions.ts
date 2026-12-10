import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cleanDigits, isValidCPF } from "@/lib/cpf";
import { STANDALONE_DYNAMIC_CATEGORY, STANDALONE_FIXED_CATEGORY } from "@/lib/links.functions";
import type { PSPCapabilities, PSPPaymentStatus } from "@/lib/psp/types";

export interface PublicCheckoutData {
  linkId: string;
  slug: string;
  priceCents: number;
  allowDynamicAmount: boolean;
  isStandalone: boolean;
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  productKind: "physical" | "digital";
  pspConfigured: boolean;
  capabilities: PSPCapabilities;
}

export type CheckoutChargeOutcome =
  | {
      ok: true;
      transactionId: string;
      status: PSPPaymentStatus;
      qrCodeBase64: string;
      copyPaste: string;
      expiresAt: string | null;
    }
  | {
      ok: false;
      code: "psp_not_configured" | "invalid_input" | "link_unavailable" | "psp_error";
      message: string;
    };

const slugInputSchema = z.object({
  slug: z.string().min(6).max(40),
});

export const getCheckoutBySlug = createServerFn({ method: "GET" })
  .validator(slugInputSchema)
  .handler(async ({ data }): Promise<PublicCheckoutData | null> => {
    const [{ supabaseAdmin }, { getDefaultPSP }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/psp/mercadopago.server"),
    ]);

    const { data: link, error } = await supabaseAdmin
      .from("payment_links")
      .select("id, slug, price_cents, active, product:products(id, name, description, image_url, kind, status, category)")
      .eq("slug", data.slug)
      .maybeSingle();

    if (error !== null || link === null || !link.active) {
      return null;
    }
    const product = link.product;
    if (product === null || product.status !== "active") {
      return null;
    }

    // Se o bucket product-images for privado, gera URL assinada temporária para o checkout público.
    let resolvedImageUrl = product.image_url;
    if (resolvedImageUrl !== null) {
      const marker = "/storage/v1/object/public/product-images/";
      const idx = resolvedImageUrl.indexOf(marker);
      if (idx !== -1) {
        const objectPath = decodeURIComponent(resolvedImageUrl.slice(idx + marker.length));
        const { data: signed } = await supabaseAdmin.storage
          .from("product-images")
          .createSignedUrl(objectPath, 3600);
        if (signed !== null) {
          resolvedImageUrl = signed.signedUrl;
        }
      }
    }

    const psp = getDefaultPSP();
    const isDynamic = product.category === STANDALONE_DYNAMIC_CATEGORY;
    const isStandalone = isDynamic || product.category === STANDALONE_FIXED_CATEGORY;
    return {
      linkId: link.id,
      slug: link.slug,
      priceCents: link.price_cents,
      allowDynamicAmount: isDynamic,
      isStandalone,
      productName: product.name,
      productDescription: product.description,
      productImageUrl: resolvedImageUrl,
      productKind: product.kind,
      pspConfigured: psp.isConfigured(),
      capabilities: psp.capabilities,
    };
  });

const chargeInputSchema = z.object({
  slug: z.string().min(6).max(40),
  buyerName: z.string().min(2).max(120),
  buyerEmail: z.email(),
  buyerCpf: z.string().min(11).max(18),
  buyerPhone: z.string().max(24).optional(),
  idempotencyKey: z.string().min(8).max(80),
  customAmountCents: z.number().int().min(100).max(50_000_000).optional(),
  customTitle: z.string().min(1).max(120).optional(),
  externalRef: z.string().max(120).optional(),
});

export const createPixCheckoutCharge = createServerFn({ method: "POST" })
  .validator(chargeInputSchema)
  .handler(async ({ data }): Promise<CheckoutChargeOutcome> => {
    const cpf = cleanDigits(data.buyerCpf);
    if (!isValidCPF(cpf)) {
      return { ok: false, code: "invalid_input", message: "CPF inválido. Confira os dígitos informados." };
    }

    const [{ supabaseAdmin }, { getDefaultPSP }, { getRequest }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/psp/mercadopago.server"),
      import("@tanstack/react-start/server"),
    ]);

    const psp = getDefaultPSP();
    if (!psp.isConfigured()) {
      return {
        ok: false,
        code: "psp_not_configured",
        message:
          "O provedor de pagamento (Mercado Pago sandbox) ainda não foi configurado neste ambiente. Configure MP_ACCESS_TOKEN nas variáveis de ambiente do servidor.",
      };
    }

    const { data: link, error: linkError } = await supabaseAdmin
      .from("payment_links")
      .select("id, user_id, slug, price_cents, active, product:products(id, name, status, category)")
      .eq("slug", data.slug)
      .maybeSingle();

    if (linkError !== null || link === null || !link.active || link.product === null || link.product.status !== "active") {
      return { ok: false, code: "link_unavailable", message: "Este link de pagamento não está mais disponível." };
    }

    // Somente links dinâmicos aceitam valor enviado via URL/comprador; links fixos sempre usam link.price_cents.
    const isDynamic = link.product.category === STANDALONE_DYNAMIC_CATEGORY;
    const finalAmountCents =
      isDynamic && data.customAmountCents !== undefined ? data.customAmountCents : link.price_cents;
    const finalTitle =
      isDynamic && data.customTitle !== undefined ? data.customTitle.trim() : link.product.name;

    const transactionId = crypto.randomUUID();
    const request = getRequest();
    const origin = request.headers.get("origin");
    const notificationUrl =
      origin !== null && origin.startsWith("https://") ? `${origin}/api/webhooks/mercadopago` : undefined;

    try {
      const charge = await psp.createPixCharge({
        amountCents: finalAmountCents,
        description: finalTitle,
        externalReference: transactionId,
        payerName: data.buyerName.trim(),
        payerEmail: data.buyerEmail.trim().toLowerCase(),
        payerCpf: cpf,
        idempotencyKey: data.idempotencyKey,
        notificationUrl,
      });

      const { error: insertError } = await supabaseAdmin.from("transactions").insert({
        id: transactionId,
        user_id: link.user_id,
        amount_cents: finalAmountCents,
        currency: "BRL",
        status: charge.status,
        payment_method: "pix",
        description: finalTitle,
        external_id: charge.pspPaymentId,
        metadata: {
          psp: psp.providerName,
          payment_link_id: link.id,
          product_id: link.product.id,
          slug: link.slug,
          external_reference: data.externalRef ?? null,
          idempotency_key: data.idempotencyKey,
          buyer_name: data.buyerName.trim(),
          buyer_email: data.buyerEmail.trim().toLowerCase(),
          buyer_phone: data.buyerPhone === undefined ? null : cleanDigits(data.buyerPhone),
          expires_at: charge.expiresAt,
        },
      });

      if (insertError !== null) {
        return { ok: false, code: "psp_error", message: "Cobrança gerada, mas falhou ao registrar. Tente novamente." };
      }

      return {
        ok: true,
        transactionId,
        status: charge.status,
        qrCodeBase64: charge.qrCodeBase64,
        copyPaste: charge.copyPaste,
        expiresAt: charge.expiresAt,
      };
    } catch {
      return {
        ok: false,
        code: "psp_error",
        message: "Não foi possível gerar a cobrança Pix no provedor agora. Tente novamente em instantes.",
      };
    }
  });

const statusInputSchema = z.object({
  transactionId: z.uuid(),
});

export const getCheckoutStatus = createServerFn({ method: "GET" })
  .validator(statusInputSchema)
  .handler(async ({ data }): Promise<{ status: PSPPaymentStatus } | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .select("status")
      .eq("id", data.transactionId)
      .maybeSingle();
    if (error !== null || tx === null) {
      return null;
    }
    return { status: tx.status };
  });
