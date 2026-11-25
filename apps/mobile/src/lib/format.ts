const SHORT_DATE: Intl.DateTimeFormatOptions = { month: "numeric", day: "numeric", year: "2-digit" };

export function shortDate(iso: string | Date): string {
  return new Date(iso).toLocaleDateString(undefined, SHORT_DATE);
}

export function today(): string {
  return toDay(new Date());
}

export function toDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function dayToIso(day: string): string {
  return fromDay(day).toISOString();
}

export function formatQuantity(quantity: number, assetType: "stock" | "crypto"): string {
  return quantity.toFixed(assetType === "crypto" ? 4 : 1);
}

export function parseNumber(value: string): number {
  return parseFloat(value.replace(",", "."));
}
