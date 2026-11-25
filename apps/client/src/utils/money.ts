export { formatCurrency, formatMoney, signedCurrency, signedMoney, signedPct } from "@invapp/shared";

export function gainColor(value: number): string {
  return value >= 0 ? "var(--text-success)" : "var(--text-danger)";
}
