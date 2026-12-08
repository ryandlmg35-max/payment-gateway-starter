function escapeCsvCell(value: string): string {
  // Neutraliza injeção de fórmula em planilhas (=, +, -, @) e escapa aspas.
  const safe = /^[=+\-@]/u.test(value) ? `'${value}` : value;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildCsv(headers: Array<string>, rows: Array<Array<string>>): string {
  const lines = [
    headers.map((cell) => escapeCsvCell(cell)).join(","),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadCsv(filename: string, headers: Array<string>, rows: Array<Array<string>>): void {
  const content = buildCsv(headers, rows);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
