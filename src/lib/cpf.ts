export function cleanDigits(value: string): string {
  return value.replaceAll(/\D/gu, "");
}

export function formatCPF(value: string): string {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 3) {
    return digits;
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatPhoneBR(value: string): string {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isValidCPF(raw: string): boolean {
  const digits = cleanDigits(raw);
  if (digits.length !== 11 || /^(\d)\1{10}$/u.test(digits)) {
    return false;
  }
  const nums = Array.from(digits, Number);
  let sum1 = 0;
  for (let i = 0; i < 9; i += 1) {
    sum1 += (nums[i] ?? 0) * (10 - i);
  }
  const d1 = ((sum1 * 10) % 11) % 10;
  if (d1 !== nums[9]) {
    return false;
  }
  let sum2 = 0;
  for (let i = 0; i < 10; i += 1) {
    sum2 += (nums[i] ?? 0) * (11 - i);
  }
  const d2 = ((sum2 * 10) % 11) % 10;
  return d2 === nums[10];
}
