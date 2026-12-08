import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const webhookPayloadSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  type: z.string().optional(),
  action: z.string().optional(),
  data: z
    .object({
      id: z.union([z.string(), z.number()]).optional(),
    })
    .optional(),
});

const metadataSchema = z.object({
  payment_link_id: z.string().optional(),
});

export const Route = createFileRoute("/api/webhooks/mercadopago")({
  server: {
    handlers: {
      POST: async ({ request }): Promise<Response> => {
        const [
          { getDefaultPSP, getMercadoPagoWebhookSecret, verifyMercadoPagoSignature },
          { supabaseAdmin },
          { calculatePixFeeCents, getPlatformFeesServer, recordSaleInLedger },
        ] = await Promise.all([
          import("@/lib/psp/mercadopago.server"),
          import("@/integrations/supabase/client.server"),
          import("@/lib/ledger.server"),
        ]);

        const secret = getMercadoPagoWebhookSecret();
        if (secret === null) {
          return new Response(JSON.stringify({ error: "webhook_not_configured" }), {
            status: 503,
            headers: { "content-type": "application/json" },
          });
        }

        const url = new URL(request.url);
        const rawBody = await request.text();
        let parsedBody: z.infer<typeof webhookPayloadSchema> = {};
        if (rawBody.trim() !== "") {
          try {
            const result = webhookPayloadSchema.safeParse(JSON.parse(rawBody));
            if (result.success) {
              parsedBody = result.data;
            }
          } catch {
            return new Response(JSON.stringify({ error: "invalid_json" }), {
              status: 400,
              headers: { "content-type": "application/json" },
            });
          }
        }

        const dataId =
          url.searchParams.get("data.id") ??
          (parsedBody.data?.id === undefined ? null : String(parsedBody.data.id));
        const xRequestId = request.headers.get("x-request-id");

        const valid = await verifyMercadoPagoSignature({
          xSignature: request.headers.get("x-signature"),
          xRequestId,
          dataId,
          secret,
        });

        if (!valid || dataId === null) {
          return new Response(JSON.stringify({ error: "invalid_signature" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        // Anti-replay persistido no banco (UNIQUE (psp, event_id))
        const eventId = xRequestId ?? `${parsedBody.action ?? "event"}:${dataId}`;
        const { error: replayErr } = await supabaseAdmin.from("webhook_events").insert({
          psp: "mercadopago",
          event_id: eventId,
          payload: {
            action: parsedBody.action ?? null,
            type: parsedBody.type ?? null,
            data_id: dataId,
          },
        });
        if (replayErr !== null && replayErr.code === "23505") {
          return new Response(JSON.stringify({ duplicate: true }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        const psp = getDefaultPSP();
        if (!psp.isConfigured()) {
          return new Response(JSON.stringify({ error: "psp_not_configured" }), {
            status: 503,
            headers: { "content-type": "application/json" },
          });
        }

        if (!/^\d+$/u.test(dataId)) {
          return new Response(JSON.stringify({ ignored: true }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        let info;
        try {
          info = await psp.getPayment(dataId);
        } catch (error) {
          // Pagamento inexistente (ex.: teste do painel com id 123456): responde 200.
          if (error instanceof Error && error.message === "PSP_ERROR:404") {
            return new Response(JSON.stringify({ ignored: true }), {
              status: 200,
              headers: { "content-type": "application/json" },
            });
          }
          throw error;
        }

        const { data: tx } = await supabaseAdmin
          .from("transactions")
          .select("id, user_id, amount_cents, status, metadata")
          .eq("external_id", info.pspPaymentId)
          .maybeSingle();

        if (tx === null) {
          return new Response(JSON.stringify({ ignored: true }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (tx.status !== info.status) {
          const { error: updateErr } = await supabaseAdmin
            .from("transactions")
            .update({ status: info.status })
            .eq("id", tx.id)
            .eq("status", tx.status);

          if (updateErr === null && tx.status === "pending" && info.status === "paid") {
            const fees = await getPlatformFeesServer();
            const feeCents = calculatePixFeeCents(tx.amount_cents, fees);

            // Lançamento imutável no ledger (idempotente por sale:<tx.id>)
            await recordSaleInLedger({
              sellerId: tx.user_id,
              paymentId: tx.id,
              grossCents: tx.amount_cents,
              feeCents,
            });

            const meta = metadataSchema.safeParse(tx.metadata);
            const linkId = meta.success ? meta.data.payment_link_id : undefined;
            if (linkId !== undefined) {
              const { data: link } = await supabaseAdmin
                .from("payment_links")
                .select("sales_count")
                .eq("id", linkId)
                .maybeSingle();
              if (link !== null) {
                await supabaseAdmin
                  .from("payment_links")
                  .update({ sales_count: link.sales_count + 1 })
                  .eq("id", linkId);
              }
            }
          }
        }

        await supabaseAdmin
          .from("webhook_events")
          .update({ processed_at: new Date().toISOString() })
          .eq("psp", "mercadopago")
          .eq("event_id", eventId);

        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
