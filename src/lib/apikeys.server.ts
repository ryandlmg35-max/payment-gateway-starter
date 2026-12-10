import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface StoredApiKeyMeta {
  id: string;
  label: string;
  prefix: string;
  keyHash: string;
  active: boolean;
  createdAt: string;
}

const apiKeyMetaSchema = z.object({
  id: z.string(),
  label: z.string(),
  prefix: z.string(),
  keyHash: z.string(),
  active: z.boolean(),
  createdAt: z.string(),
});

const userKeyListSchema = z.array(apiKeyMetaSchema);

const hashRecordSchema = z.object({
  userId: z.string(),
  keyId: z.string(),
  active: z.boolean(),
});

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateRawApiKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `vexli_live_${hex}`;
}

export async function listUserApiKeys(userId: string): Promise<Array<StoredApiKeyMeta>> {
  const { data } = await supabaseAdmin
    .from("platform_settings")
    .select("value")
    .eq("key", `apikeys_user:${userId}`)
    .maybeSingle();

  if (data === null) {
    return [];
  }
  const parsed = userKeyListSchema.safeParse(data.value);
  return parsed.success ? parsed.data : [];
}

export async function createUserApiKey(
  userId: string,
  label: string,
): Promise<{ rawKey: string; meta: StoredApiKeyMeta }> {
  const rawKey = generateRawApiKey();
  const keyHash = await sha256Hex(rawKey);
  const meta: StoredApiKeyMeta = {
    id: crypto.randomUUID(),
    label: label.trim(),
    prefix: rawKey.slice(0, 18),
    keyHash,
    active: true,
    createdAt: new Date().toISOString(),
  };

  const existing = await listUserApiKeys(userId);
  const nextList = [meta, ...existing].slice(0, 15);

  await supabaseAdmin.from("platform_settings").upsert([
    {
      key: `apikeys_user:${userId}`,
      value: nextList.map((k) => ({
        id: k.id,
        label: k.label,
        prefix: k.prefix,
        keyHash: k.keyHash,
        active: k.active,
        createdAt: k.createdAt,
      })),
      updated_by: userId,
    },
    {
      key: `apikey_hash:${keyHash}`,
      value: { userId, keyId: meta.id, active: true },
      updated_by: userId,
    },
  ]);

  await supabaseAdmin.from("audit_logs").insert({
    actor_id: userId,
    action: "seller.api_key_created",
    target_type: "api_key",
    target_id: meta.id,
    meta: { label: meta.label, prefix: meta.prefix },
  });

  return { rawKey, meta };
}

export async function revokeUserApiKey(userId: string, keyId: string): Promise<boolean> {
  const existing = await listUserApiKeys(userId);
  const target = existing.find((k) => k.id === keyId);
  if (target === undefined) {
    return false;
  }

  await supabaseAdmin.from("platform_settings").upsert([
    {
      key: `apikeys_user:${userId}`,
      value: existing.map((k) => ({
        id: k.id,
        label: k.label,
        prefix: k.prefix,
        keyHash: k.keyHash,
        active: k.id === keyId ? false : k.active,
        createdAt: k.createdAt,
      })),
      updated_by: userId,
    },
    {
      key: `apikey_hash:${target.keyHash}`,
      value: { userId, keyId: target.id, active: false },
      updated_by: userId,
    },
  ]);

  await supabaseAdmin.from("audit_logs").insert({
    actor_id: userId,
    action: "seller.api_key_revoked",
    target_type: "api_key",
    target_id: target.id,
    meta: { prefix: target.prefix },
  });

  return true;
}

export async function verifyBearerApiKey(authHeader: string | null): Promise<string | null> {
  if (authHeader === null || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token.startsWith("vexli_live_") || token.length < 30) {
    return null;
  }
  const keyHash = await sha256Hex(token);
  const { data } = await supabaseAdmin
    .from("platform_settings")
    .select("value")
    .eq("key", `apikey_hash:${keyHash}`)
    .maybeSingle();

  if (data === null) {
    return null;
  }
  const parsed = hashRecordSchema.safeParse(data.value);
  if (!parsed.success || !parsed.data.active) {
    return null;
  }
  return parsed.data.userId;
}
