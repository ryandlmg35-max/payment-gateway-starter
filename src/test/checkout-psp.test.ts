import { describe, expect, it } from "vitest";

import { computeAwardProgress } from "@/lib/awards";
import { formatCPF, formatPhoneBR, isValidCPF } from "@/lib/cpf";
import { buildCsv } from "@/lib/csv";
import { verifyMercadoPagoSignature } from "@/lib/psp/mercadopago.server";

async function sign(manifest: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(manifest));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("CPF and phone helpers", () => {
  it("validates CPF checksum and rejects repeated digits", () => {
    expect(isValidCPF("52998224725")).toBe(true);
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(isValidCPF("52998224726")).toBe(false);
    expect(isValidCPF("123")).toBe(false);
  });

  it("formats CPF and Brazilian phone numbers", () => {
    expect(formatCPF("52998224725")).toBe("529.982.247-25");
    expect(formatPhoneBR("11987654321")).toBe("(11) 98765-4321");
  });
});

describe("Mercado Pago webhook signature", () => {
  it("accepts valid signature within timestamp window", async () => {
    const secret = "whsec_test_123";
    const now = 1_700_000_000;
    const manifest = `id:123456;request-id:req-1;ts:${String(now)};`;
    const v1 = await sign(manifest, secret);

    const ok = await verifyMercadoPagoSignature({
      xSignature: `ts=${String(now)},v1=${v1}`,
      xRequestId: "req-1",
      dataId: "123456",
      secret,
      nowSeconds: now + 10,
    });
    expect(ok).toBe(true);
  });

  it("rejects tampered signature or expired timestamp (anti-replay)", async () => {
    const secret = "whsec_test_123";
    const now = 1_700_000_000;
    const manifest = `id:123456;request-id:req-1;ts:${String(now)};`;
    const v1 = await sign(manifest, secret);

    const expired = await verifyMercadoPagoSignature({
      xSignature: `ts=${String(now)},v1=${v1}`,
      xRequestId: "req-1",
      dataId: "123456",
      secret,
      nowSeconds: now + 600,
    });
    expect(expired).toBe(false);

    const tampered = await verifyMercadoPagoSignature({
      xSignature: `ts=${String(now)},v1=${v1}`,
      xRequestId: "req-1",
      dataId: "999999",
      secret,
      nowSeconds: now + 10,
    });
    expect(tampered).toBe(false);
  });
});

describe("CSV export builder", () => {
  it("escapes quotes, commas and neutralizes formula injection", () => {
    const csv = buildCsv(["Nome", "Valor"], [['Produto "A", Pro', "=CMD|'/C calc'!A0"]]);
    expect(csv).toContain('"Produto ""A"", Pro"');
    expect(csv).toContain("'=CMD|'/C calc'!A0");
  });
});

describe("VEXLI award plaques progress", () => {
  it("computes unlocked plaques and remaining amount accurately", () => {
    const start = computeAwardProgress(0);
    expect(start.unlocked).toHaveLength(0);
    expect(start.next?.id).toBe("10k");
    expect(start.remainingCents).toBe(1_000_000);

    const mid = computeAwardProgress(3_000_000);
    expect(mid.unlocked.map((t) => t.id)).toEqual(["10k"]);
    expect(mid.current?.id).toBe("10k");
    expect(mid.next?.id).toBe("50k");
    expect(mid.progressPct).toBe(50);

    const max = computeAwardProgress(600_000_000);
    expect(max.unlocked).toHaveLength(6);
    expect(max.next).toBeNull();
    expect(max.progressPct).toBe(100);
  });
});
