import { Lease, Position, RealEstate } from "./types";

const DAY_MS = 1000 * 60 * 60 * 24;

export function realEstateStats(property: RealEstate) {
  const totalDays = (Date.now() - new Date(property.purchaseDate).getTime()) / DAY_MS;
  let occupiedDays = 0;
  let totalRentEarned = 0;
  for (const t of property.transactions) {
    const days = (new Date(t.endDate).getTime() - new Date(t.startDate).getTime()) / DAY_MS;
    occupiedDays += days;
    totalRentEarned += (days / 30.4375) * t.monthlyRent;
  }
  const occupancyPct = totalDays > 0 ? (occupiedDays / totalDays) * 100 : 0;
  const years = totalDays / 365.25;
  const annualNet = years > 0 ? totalRentEarned / years : 0;
  const annualNetPct = property.purchasePrice > 0 ? (annualNet / property.purchasePrice) * 100 : 0;
  const capitalGain = property.currentValue != null ? property.currentValue - property.purchasePrice : 0;
  return { occupancyPct, annualNet, annualNetPct, totalReturn: totalRentEarned + capitalGain };
}

export function activeLease(property: RealEstate): Lease | undefined {
  const now = Date.now();
  return property.transactions.find(
    (t) => new Date(t.startDate).getTime() <= now && now <= new Date(t.endDate).getTime(),
  );
}

export function totalPosition(position: Position): number {
  return position.transactions
    .filter((t) => t.type === "BUY")
    .reduce((sum, t) => sum + t.quantityChange * t.pricePerUnit, 0);
}

export function pctChange(position: Position, currentPrice: number | undefined): number | null {
  const avg = position.price;
  return currentPrice != null && avg != null && avg !== 0 ? ((currentPrice - avg) / avg) * 100 : null;
}

export function positionReturn(position: Position, currentPrice: number | undefined): number | null {
  const avg = position.price;
  return currentPrice != null && avg != null ? (currentPrice - avg) * position.quantity : null;
}

export function lastTradeDate(position: Position): Date | null {
  if (!position.transactions?.length) return null;
  return new Date(Math.max(...position.transactions.map((t) => new Date(t.date).getTime())));
}
