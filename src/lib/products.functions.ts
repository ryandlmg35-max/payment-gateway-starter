import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 5 * 1024 * 1024;
const BUCKET = "product-images";

const uploadInputSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(60),
  base64Data: z.string().min(1),
});

export type UploadProductImageOutcome =
  | { url: string; error: null }
  | { url: null; error: string };

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.codePointAt(i) ?? 0;
  }
  return bytes;
}

export const uploadProductImageServer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(uploadInputSchema)
  .handler(async ({ context, data }): Promise<UploadProductImageOutcome> => {
    if (!ALLOWED_TYPES.has(data.contentType)) {
      return { url: null, error: "Formato inválido. Use PNG, JPG, WEBP ou GIF." };
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64ToBytes(data.base64Data);
    } catch {
      return { url: null, error: "Arquivo de imagem corrompido." };
    }

    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
      return { url: null, error: "A imagem deve ter entre 1 byte e 5 MB." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Garante que o bucket exista e esteja público para servir imagens por URL direta.
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    const existing = buckets?.find((b) => b.id === BUCKET);
    if (existing === undefined) {
      const { error: createErr } = await supabaseAdmin.storage.createBucket(BUCKET, {
        public: true,
        fileSizeLimit: MAX_BYTES,
        allowedMimeTypes: Array.from(ALLOWED_TYPES),
      });
      if (createErr !== null && !createErr.message.toLowerCase().includes("already exists")) {
        return { url: null, error: `Falha ao preparar storage: ${createErr.message}` };
      }
    } else if (!existing.public) {
      await supabaseAdmin.storage.updateBucket(BUCKET, { public: true });
    }

    const rawExt = data.fileName.split(".").pop()?.toLowerCase().replaceAll(/[^a-z0-9]/gu, "") ?? "png";
    const ext = rawExt === "" ? "png" : rawExt;
    const objectPath = `${context.userId}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(objectPath, bytes, {
        contentType: data.contentType,
        upsert: false,
      });

    if (uploadError !== null) {
      return { url: null, error: `Erro no upload: ${uploadError.message}` };
    }

    const { data: publicUrlData } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(objectPath);
    return { url: publicUrlData.publicUrl, error: null };
  });
