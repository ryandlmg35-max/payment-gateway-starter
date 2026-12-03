export function parseBRLToCents(raw: string): number | null {
  const cleaned = raw.trim().replaceAll("R$", "").replaceAll(/\s+/gu, "");
  if (cleaned === "") {
    return null;
  }
  const normalized = cleaned.includes(",")
    ? cleaned.replaceAll(".", "").replace(",", ".")
    : cleaned;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  const cents = Math.round(value * 100);
  return cents > 0 ? cents : null;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export const SLUG_PATTERN = /^[a-z0-9-]{6,40}$/u;

export function normalizeSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036F]/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/gu, "-")
    .replaceAll(/-+/gu, "-")
    .replaceAll(/^-|-$/gu, "")
    .slice(0, 40);
}

export function generateSlug(base?: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).replaceAll(/[^a-z0-9]/gu, "x");
  const clean = base === undefined ? "" : normalizeSlug(base).slice(0, 28);
  const candidate = clean === "" ? `pix-${suffix}` : `${clean}-${suffix}`;
  return candidate.length >= 6 ? candidate : `${candidate}000000`.slice(0, 6);
}
