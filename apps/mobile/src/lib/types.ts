export type TradeType = "BUY" | "SELL";

export type Asset = {
  id: string;
  name: string;
  ticker: string;
  exchange: string | null;
  type: string | null;
  currentPrice?: number | null;
};

export type PositionTransaction = {
  id: string;
  type: TradeType;
  quantityChange: number;
  pricePerUnit: number;
  date: string;
};

export type Position = {
  portfolioId: string;
  assetId: string;
  quantity: number;
  price?: number | null;
  asset: Asset;
  transactions: PositionTransaction[];
};

export type CouponFrequency = "ANNUAL" | "SEMI_ANNUAL" | "QUARTERLY" | "MONTHLY";

export const FREQUENCY_LABEL: Record<CouponFrequency, string> = {
  ANNUAL: "Annual",
  SEMI_ANNUAL: "Semi-annual",
  QUARTERLY: "Quarterly",
  MONTHLY: "Monthly",
};

export const BOND_CURRENCIES = ["USD", "EUR", "GBP", "UAH"];
export const CURRENCIES = ["USD", "EUR", "UAH"];

export type Bond = {
  id: string;
  isin: string;
  name: string;
  faceValue: number;
  couponRate: number;
  couponFrequency: CouponFrequency;
  currency: string;
  quantity: number;
  purchasePrice: number;
  currentValue: number | null;
  purchaseDate: string;
  maturityDate: string | null;
  transactions?: { id: string; type: TradeType; quantity: number; pricePerUnit: number; date: string }[];
};

export const REAL_ESTATE_TYPES = ["APARTMENT", "HOUSE", "COMMERCIAL", "PARKING_LOT", "OTHER"] as const;

export const REAL_ESTATE_LABEL: Record<string, string> = {
  APARTMENT: "Apartment",
  HOUSE: "House",
  COMMERCIAL: "Commercial",
  PARKING_LOT: "Parking lot",
  OTHER: "Other",
};

export type Lease = { id: string; startDate: string; endDate: string; monthlyRent: number };

export type RealEstate = {
  id: string;
  code: string | null;
  name: string;
  type: string;
  purchaseDate: string;
  purchasePrice: number;
  currentValue: number | null;
  rooms: number | null;
  totalArea: number | null;
  transactions: Lease[];
};

export type MixedAsset = {
  id: string;
  name: string;
  quantity: number;
  purchasePrice: number;
  purchaseDate: string;
  currentValue: number | null;
};

export type CashCategory = "GENERAL" | "STOCK" | "CRYPTO";

export type Cash = {
  id: string;
  name: string | null;
  currency: string;
  amount: number;
  category?: CashCategory | null;
};

export type Portfolio = {
  id: string;
  name: string;
  goal?: number | null;
  displayCurrency?: string | null;
  stockPositions: Position[];
  cryptoPositions: Position[];
  bonds: Bond[];
  realEstateAssets: RealEstate[];
  mixedAssets: MixedAsset[];
  cash: Cash[];
};
