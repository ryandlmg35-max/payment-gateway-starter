import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { cleanDigits, isValidCPF } from "@/lib/cpf";
import { STANDALONE_FIXED_CATEGORY } from "@/lib/links.functions";
import { generateSlug } from "@/lib/money";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Authorization, Content-Type, Idempotency-Key",
  "content-type": "application/json",
};

function jsonResponse(payload: Json, status: number): Response {
  return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS });
}

const createCheckoutApiSchema = z.object({
  amount_cents: z.number().int().min(100).max(50_000_000),
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  external_reference: z.string().max(120).optional(),
  mode: z.enum(["hosted", "pix_direct"]).default("hosted"),
  payer: z
    .object({
      name: z.string().min(2).max(120),
      email: z.email(),
      cpf: z.string().min(11).max(18),
      phone: z.string().max(24).optional(),
    })
    .optional(),
});

export const Route = createFileRoute("/api/v1/checkout")({
  server: {
    handlers: {
      OPTIONS: (): Response => new Response(null, { status: 204, headers: CORS_HEADERS }),

      GET: async ({ request }): Promise<Response> => {
        const [{ verifyBearerApiKey }, { supabaseAdmin }] = await Promise.all([
          import("@/lib/apikeys.server"),
          import("@/integrations/supabase/client.server"),
        ]);

        const sellerId = await verifyBearerApiKey(request.headers.get("authorization"));
        if (sellerId === null) {
          return jsonResponse({ error: "unauthorized", message: "Chave de API ausente ou inválida." }, 401);
        }

        const url = new URL(request.url);
        const txId = url.searchParams.get("id");
        if (txId === null || !z.uuid().safeParse(txId).success) {
          return jsonResponse({ error: "invalid_id", message: "Informe ?id=<uuid> da transação." }, 400);
        }

        const { data: tx } = await supabaseAdmin
          .from("transactions")
          .select("id, amount_cents, currency, status, payment_method, description, external_id, metadata, created_at, updated_at")
          .eq("id", txId)
          .eq("user_id", sellerId)
          .maybeSingle();

        if (tx === null) {
          return jsonResponse({ error: "not_found", message: "Transação não encontrada." }, 404);
        }

        return jsonResponse({ ok: true, transaction: tx }, 200);
      },

      POST: async ({ request }): Promise<Response> => {
        const [{ verifyBearerApiKey }, { supabaseAdmin }, { getDefaultPSP }] = await Promise.all([
          import("@/lib/apikeys.server"),
          import("@/integrations/supabase/client.server"),
          import("@/lib/psp/mercadopago.server"),
        ]);

        const sellerId = await verifyBearerApiKey(request.headers.get("authorization"));
        if (sellerId === null) {
          return jsonResponse({ error: "unauthorized", message: "Chave de API ausente ou inválida." }, 401);
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return jsonResponse({ error: "invalid_json", message: "Corpo JSON inválido." }, 400);
        }

        const parsed = createCheckoutApiSchema.safeParse(raw);
        if (!parsed.success) {
          return jsonResponse(
            { error: "validation_error", message: "Verifique amount_cents (>= 100) e title." },
            422,
          );
        }

        const input = parsed.data;
        const origin = new URL(request.url).origin;

        // Modo 1: Sessão de checkout hospedado VEXLI (gera URL exclusiva com o valor da loja)
        if (input.mode === "hosted") {
          const slug = generateSlug(input.title);
          const trimmedDesc = input.description?.trim() ?? "";
          const { data: product, error: prodErr } = await supabaseAdmin
            .from("products")
            .insert({
              user_id: sellerId,
              name: input.title.trim(),
              description: trimmedDesc === "" ? null : trimmedDesc,
              price_cents: input.amount_cents,
              category: STANDALONE_FIXED_CATEGORY,
              kind: "digital",
              status: "active",
            })
            .select("id")
            .single();

          if (prodErr !== null) {
            return jsonResponse({ error: "create_failed", message: "Falha ao criar sessão de checkout." }, 500);
          }

          const { data: link, error: linkErr } = await supabaseAdmin
            .from("payment_links")
            .insert({
              user_id: sellerId,
              product_id: product.id,
              slug,
              price_cents: input.amount_cents,
              active: true,
            })
            .select("id, slug")
            .single();

          if (linkErr !== null) {
            await supabaseAdmin.from("products").delete().eq("id", product.id);
            return jsonResponse({ error: "create_failed", message: "Falha ao gerar URL do checkout." }, 500);
          }

          const queryRef =
            input.external_reference === undefined
              ? ""
              : `?ref=${encodeURIComponent(input.external_reference)}`;

          return jsonResponse(
            {
              ok: true,
              mode: "hosted",
              link_id: link.id,
              slug: link.slug,
              amount_cents: input.amount_cents,
              checkout_url: `${origin}/c/${link.slug}${queryRef}`,
            },
            201,
          );
        }

        // Modo 2: Pix transparente direto via API
        if (input.payer === undefined) {
          return jsonResponse(
            { error: "missing_payer", message: "Para mode='pix_direct', envie payer (name, email, cpf)." },
            422,
          );
        }
        const cpf = cleanDigits(input.payer.cpf);
        if (!isValidCPF(cpf)) {
          return jsonResponse({ error: "invalid_cpf", message: "CPF do comprador inválido." }, 422);
        }

        const psp = getDefaultPSP();
        if (!psp.isConfigured()) {
          return jsonResponse(
            { error: "psp_not_configured", message: "Provedor de pagamento não configurado no servidor." },
            503,
          );
        }

        const transactionId = crypto.randomUUID();
        const idempotencyKey = request.headers.get("idempotency-key") ?? transactionId;
        const notificationUrl = origin.startsWith("https://")
          ? `${origin}/api/webhooks/mercadopago`
          : undefined;

        try {
          const charge = await psp.createPixCharge({
            amountCents: input.amount_cents,
            description: input.title.trim(),
            externalReference: transactionId,
            payerName: input.payer.name.trim(),
            payerEmail: input.payer.email.trim().toLowerCase(),
            payerCpf: cpf,
            idempotencyKey,
            notificationUrl,
          });

          const { error: txErr } = await supabaseAdmin.from("transactions").insert({
            id: transactionId,
            user_id: sellerId,
            amount_cents: input.amount_cents,
            currency: "BRL",
            status: charge.status,
            payment_method: "pix",
            description: input.title.trim(),
            external_id: charge.pspPaymentId,
            metadata: {
              psp: psp.providerName,
              source: "api_v1",
              external_reference: input.external_reference ?? null,
              idempotency_key: idempotencyKey,
              buyer_name: input.payer.name.trim(),
              buyer_email: input.payer.email.trim().toLowerCase(),
              buyer_phone: input.payer.phone === undefined ? null : cleanDigits(input.payer.phone),
              expires_at: charge.expiresAt,
            },
          });

          if (txErr !== null) {
            return jsonResponse({ error: "persist_failed", message: "Falha ao registrar transação." }, 500);
          }

          return jsonResponse(
            {
              ok: true,
              mode: "pix_direct",
              transaction_id: transactionId,
              status: charge.status,
              amount_cents: input.amount_cents,
              pix_copy_paste: charge.copyPaste,
              pix_qr_code_base64: charge.qrCodeBase64,
              expires_at: charge.expiresAt,
            },
            201,
          );
        } catch {
          return jsonResponse({ error: "psp_error", message: "Erro ao gerar cobrança Pix no provedor." }, 502);
        }
      },
    },
  },
});
