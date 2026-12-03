import { z } from "zod";
import type {
  CreatePixChargeInput,
  PSPCapabilities,
  PSPGateway,
  PSPPaymentInfo,
  PSPPaymentStatus,
  PixChargeResult,
} from "./types";

const MP_API_BASE = "https://api.mercadopago.com";
const MAX_WEBHOOK_AGE_SECONDS = 300;

const mpPaymentResponseSchema = z.object({
  id: z.union([z.number(), z.string()]),
  status: z.string(),
  transaction_amount: z.number().optional(),
  external_reference: z.string().nullable().optional(),
  date_of_expiration: z.string().nullable().optional(),
  point_of_interaction: z
    .object({
      transaction_data: z
        .object({
          qr_code: z.string().nullable().optional(),
          qr_code_base64: z.string().nullable().optional(),
        })
        .optional(),
    })
    .optional(),
});

function mapMercadoPagoStatus(status: string): PSPPaymentStatus {
  switch (status) {
    case "approved":
      return "paid";
    case "rejected":
      return "failed";
    case "refunded":
    case "charged_back":
      return "refunded";
    case "cancelled":
    case "expired":
      return "canceled";
    default:
      return "pending";
  }
}

function getAccessToken(): string | null {
  const token = process.env["MP_ACCESS_TOKEN"]?.trim() ?? "";
  return token === "" ? null : token;
}

export function getMercadoPagoWebhookSecret(): string | null {
  const secret = process.env["MP_WEBHOOK_SECRET"]?.trim() ?? "";
  return secret === "" ? null : secret;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= (a.codePointAt(i) ?? 0) ^ (b.codePointAt(i) ?? 0);
  }
  return diff === 0;
}

export async function verifyMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret: string;
  nowSeconds?: number;
}): Promise<boolean> {
  if (xSignature === null || xRequestId === null || dataId === null) {
    return false;
  }
  const parts = new Map<string, string>();
  for (const segment of xSignature.split(",")) {
    const [k, v] = segment.split("=");
    if (k !== undefined && v !== undefined) {
      parts.set(k.trim(), v.trim());
    }
  }
  const ts = parts.get("ts");
  const v1 = parts.get("v1");
  if (ts === undefined || v1 === undefined) {
    return false;
  }
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(nowSeconds - tsNum) > MAX_WEBHOOK_AGE_SECONDS) {
    return false;
  }

  const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  return timingSafeEqualHex(toHex(sig), v1.toLowerCase());
}

interface MercadoPagoPixRequest {
  transaction_amount: number;
  description: string;
  payment_method_id: "pix";
  external_reference: string;
  payer: {
    email: string;
    first_name: string;
    last_name: string;
    identification: { type: "CPF"; number: string };
  };
  notification_url?: string;
}

export class MercadoPagoGateway implements PSPGateway {
  public readonly providerName = "mercadopago";

  public readonly capabilities: PSPCapabilities = {
    pix: true,
    card: false,
    refunds: true,
    settlements: false,
    payouts: false,
  };

  public isConfigured(): boolean {
    return getAccessToken() !== null;
  }

  public async createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult> {
    const token = getAccessToken();
    if (token === null) {
      throw new Error("PSP_NOT_CONFIGURED");
    }

    const [firstName, ...rest] = input.payerName.trim().split(/\s+/u);
    const lastName = rest.join(" ");
    const body: MercadoPagoPixRequest = {
      transaction_amount: Number((input.amountCents / 100).toFixed(2)),
      description: input.description,
      payment_method_id: "pix",
      external_reference: input.externalReference,
      payer: {
        email: input.payerEmail,
        first_name: firstName ?? "Cliente",
        last_name: lastName === "" ? "Pixora" : lastName,
        identification: {
          type: "CPF",
          number: input.payerCpf,
        },
      },
    };
    if (input.notificationUrl !== undefined) {
      body.notification_url = input.notificationUrl;
    }

    const res = await fetch(`${MP_API_BASE}/v1/payments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`PSP_ERROR:${String(res.status)}`);
    }

    const parsed = mpPaymentResponseSchema.safeParse(await res.json());
    if (!parsed.success) {
      throw new Error("PSP_INVALID_RESPONSE");
    }
    const txData = parsed.data.point_of_interaction?.transaction_data;
    const copyPaste = txData?.qr_code ?? "";
    const qrCodeBase64 = txData?.qr_code_base64 ?? "";
    if (copyPaste === "" || qrCodeBase64 === "") {
      throw new Error("PSP_MISSING_PIX_DATA");
    }

    return {
      pspPaymentId: String(parsed.data.id),
      status: mapMercadoPagoStatus(parsed.data.status),
      qrCodeBase64,
      copyPaste,
      expiresAt: parsed.data.date_of_expiration ?? null,
    };
  }

  public async getPayment(pspPaymentId: string): Promise<PSPPaymentInfo> {
    const token = getAccessToken();
    if (token === null) {
      throw new Error("PSP_NOT_CONFIGURED");
    }

    const res = await fetch(`${MP_API_BASE}/v1/payments/${encodeURIComponent(pspPaymentId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      throw new Error(`PSP_ERROR:${String(res.status)}`);
    }

    const parsed = mpPaymentResponseSchema.safeParse(await res.json());
    if (!parsed.success) {
      throw new Error("PSP_INVALID_RESPONSE");
    }
    return {
      pspPaymentId: String(parsed.data.id),
      status: mapMercadoPagoStatus(parsed.data.status),
      amountCents: Math.round((parsed.data.transaction_amount ?? 0) * 100),
      externalReference: parsed.data.external_reference ?? null,
    };
  }
}

export function getDefaultPSP(): PSPGateway {
  return new MercadoPagoGateway();
}
