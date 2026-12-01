import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  bondHoldingFromTrades,
  cashCredit,
  oversold,
  formatCurrency,
  positionFromTrades,
  signedCurrency,
  unitPrice,
} from "@invapp/shared";
import { secureFetch } from "../lib/api";
import { dayToIso } from "../lib/format";
import { Bond, CashCategory, CouponFrequency, Lease, Portfolio, Position, TradeType } from "../lib/types";
import { useAccount } from "./AccountContext";

export type TradeInput = {
  assetName: string;
  date: string;
  quantityChange: number;
  pricePerUnit: number;
  type: TradeType;
  coingeckoId?: string | null;
};

export type NewBondInput = {
  isin: string;
  name: string;
  purchasePrice: number;
  faceValue: number;
  couponRate: number;
  couponFrequency: CouponFrequency;
  currency: string;
  quantity: number;
  purchaseDate: string;
  maturityDate: string;
};

export type BondTradeInput = { type: TradeType; quantity: number; pricePerUnit: number; date: string };

export type NewPropertyInput = {
  name: string;
  type: string;
  purchasePrice: number;
  purchaseDate: string;
  totalArea: number | null;
  rooms: number | null;
};

export type LeaseInput = { monthlyRent: number; startDate: string; endDate: string };

export type NewOtherInput = {
  name: string;
  quantity: number;
  purchasePrice: number;
  purchaseDate: string;
  currentValue: number | null;
};

export type CashInput = { name: string | null; currency: string; amount: number };

// An edited trade: day is YYYY-MM-DD.
export type TradeEdit = { date: string; quantity: number; pricePerUnit: number };

type Money = (amount: number, from?: string, digits?: number) => string;

type PortfolioContextType = {
  portfolio: Portfolio | null;
  error: string | null;
  refreshing: boolean;
  refresh: () => Promise<void>;
  displayCurrency: string;
  money: Money;
  signedMoney: Money;
  livePrice: (position: Position) => number | undefined;
  rename: (name: string) => Promise<void>;
  setDisplayCurrency: (currency: string) => Promise<void>;
  addTrade: (input: TradeInput) => Promise<void>;
  sellAllPosition: (assetId: string) => Promise<void>;
  deletePosition: (assetId: string) => Promise<void>;
  updatePositionTrade: (assetId: string, tradeId: string, edit: TradeEdit) => Promise<void>;
  deletePositionTrade: (assetId: string, tradeId: string) => Promise<void>;
  createBond: (input: NewBondInput) => Promise<void>;
  addBondTrade: (bondId: string, input: BondTradeInput) => Promise<void>;
  sellAllBond: (bondId: string) => Promise<void>;
  deleteBond: (bondId: string) => Promise<void>;
  updateBondTrade: (bondId: string, tradeId: string, edit: TradeEdit) => Promise<void>;
  deleteBondTrade: (bondId: string, tradeId: string) => Promise<void>;
  createProperty: (input: NewPropertyInput) => Promise<void>;
  updatePropertyPrices: (id: string, input: { purchasePrice: number; currentValue: number | null }) => Promise<void>;
  lend: (propertyId: string, input: LeaseInput) => Promise<void>;
  updateLease: (leaseId: string, input: LeaseInput) => Promise<void>;
  terminateLease: (lease: Lease) => Promise<void>;
  sellProperty: (id: string) => Promise<void>;
  deleteProperty: (id: string) => Promise<void>;
  createOther: (input: NewOtherInput) => Promise<void>;
  updateOtherValue: (id: string, currentValue: number) => Promise<void>;
  sellOther: (id: string) => Promise<void>;
  deleteOther: (id: string) => Promise<void>;
  createCash: (input: CashInput) => Promise<void>;
  updateCash: (id: string, input: CashInput) => Promise<void>;
  deleteCash: (id: string) => Promise<void>;
};

const PortfolioContext = createContext<PortfolioContextType | undefined>(undefined);

export function PortfolioProvider({ id, children }: { id: string; children: ReactNode }) {
  const { account, convert } = useAccount();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await secureFetch(`/portfolios/${id}`);
      if (!res.ok) throw new Error();
      const data: Portfolio = await res.json();
      setPortfolio({
        ...data,
        stockPositions: data.stockPositions ?? [],
        cryptoPositions: data.cryptoPositions ?? [],
        bonds: data.bonds ?? [],
        realEstateAssets: data.realEstateAssets ?? [],
        mixedAssets: data.mixedAssets ?? [],
        cash: data.cash ?? [],
      });
      const positions = [...(data.stockPositions ?? []), ...(data.cryptoPositions ?? [])];
      positions.forEach((p) => {
        secureFetch(`/assets/price?asset=${encodeURIComponent(p.asset.ticker)}`, { skipDecrypt: true })
          .then((r) => (r.ok ? r.json() : null))
          .then((body) => {
            if (body?.price > 0) setPrices((prev) => ({ ...prev, [p.assetId]: body.price }));
          })
          .catch(() => {});
      });
    } catch {
      setError("Couldn't load the portfolio.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const send = useCallback(
    async (path: string, method: string, body?: unknown) => {
      const res = await secureFetch(path, {
        method,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error(`${method} ${path} failed`);
      await load();
    },
    [load],
  );

  const displayCurrency = portfolio?.displayCurrency ?? account?.defaultCurrency ?? "USD";

  const value = useMemo<PortfolioContextType>(() => {
    const cash = () => portfolio?.cash;
    const livePrice = (p: Position) => {
      const price = prices[p.assetId] ?? p.asset.currentPrice;
      return price != null && price > 0 ? price : undefined;
    };
    const findPosition = (match: (p: Position) => boolean) => {
      const stock = portfolio?.stockPositions.find(match);
      if (stock) return { position: stock, isCrypto: false };
      const crypto = portfolio?.cryptoPositions.find(match);
      if (crypto) return { position: crypto, isCrypto: true };
      return null;
    };
    const findBond = (bondId: string): Bond => {
      const bond = portfolio?.bonds.find((b) => b.id === bondId);
      if (!bond) throw new Error("Bond not found");
      return bond;
    };
    const findTrades = (assetId: string) => {
      const found = findPosition((p) => p.assetId === assetId);
      if (!found) throw new Error("Position not found");
      return found.position.transactions;
    };
    const assertNotOversold = (trades: { type: TradeType; quantity: number }[]) => {
      if (oversold(trades)) throw new Error("That would leave you selling more than you bought.");
    };
    const credit = (category: CashCategory, currency: string, amount: number) =>
      cashCredit(cash(), category, currency, amount);

    return {
      portfolio,
      error,
      refreshing,
      refresh,
      displayCurrency,
      money: (amount, from = "USD", digits = 0) => formatCurrency(convert(amount, from, displayCurrency), displayCurrency, digits),
      signedMoney: (amount, from = "USD", digits = 0) =>
        signedCurrency(convert(amount, from, displayCurrency), displayCurrency, digits),
      livePrice,

      rename: (name) => send(`/portfolios/${id}`, "PATCH", { id, name }),
      setDisplayCurrency: (currency) => send(`/portfolios/${id}`, "PATCH", { id, displayCurrency: currency }),

      addTrade: async (input) => {
        const ticker = input.assetName.trim().toUpperCase();
        const found = findPosition((p) => p.asset.ticker.toUpperCase() === ticker);
        const isCrypto = found?.isCrypto ?? Boolean(input.coingeckoId);
        const date = dayToIso(input.date);
        if (input.type === "SELL" && input.quantityChange > (found?.position.quantity ?? 0) + 1e-9) {
          throw new Error("You can't sell more than you hold.");
        }
        const trade = { type: input.type, quantityChange: input.quantityChange, pricePerUnit: input.pricePerUnit, date };
        const position = positionFromTrades([...(found?.position.transactions ?? []), trade]);
        const body: Record<string, unknown> = {
          ...(found ? { assetId: found.position.assetId } : { assetName: input.assetName.trim() }),
          date,
          quantityChange: input.quantityChange,
          pricePerUnit: input.pricePerUnit,
          type: input.type,
          position: { quantity: position.quantity, price: position.price },
          cash:
            input.type === "SELL"
              ? credit(isCrypto ? "CRYPTO" : "STOCK", "USD", input.quantityChange * input.pricePerUnit)
              : undefined,
        };
        if (input.coingeckoId) body.coingeckoId = input.coingeckoId;
        await send(`/portfolios/${id}/assets`, "POST", body);
      },
      sellAllPosition: async (assetId) => {
        const found = findPosition((p) => p.assetId === assetId);
        if (!found) throw new Error("Position not found");
        const price = unitPrice(livePrice(found.position), found.position.price);
        await send(`/portfolios/${id}/assets/${assetId}/sell-all`, "POST", {
          cash: credit(found.isCrypto ? "CRYPTO" : "STOCK", "USD", price * found.position.quantity),
        });
      },
      deletePosition: (assetId) => send(`/portfolios/${id}/assets`, "DELETE", { assetId }),
      // The server stores trades encrypted, so the new position totals are
      // recomputed here from the edited list of trades.
      updatePositionTrade: async (assetId, tradeId, edit) => {
        const trades = findTrades(assetId);
        const changed = { date: dayToIso(edit.date), quantityChange: edit.quantity, pricePerUnit: edit.pricePerUnit };
        const next = trades.map((t) => (t.id === tradeId ? { ...t, ...changed } : t));
        assertNotOversold(next.map((t) => ({ type: t.type, quantity: t.quantityChange })));
        const position = positionFromTrades(next);
        await send("/transactions", "PATCH", { id: tradeId, ...changed, position: { quantity: position.quantity, price: position.price } });
      },
      deletePositionTrade: async (assetId, tradeId) => {
        const next = findTrades(assetId).filter((t) => t.id !== tradeId);
        assertNotOversold(next.map((t) => ({ type: t.type, quantity: t.quantityChange })));
        const position = positionFromTrades(next);
        await send("/transactions", "DELETE", { id: tradeId, position: { quantity: position.quantity, price: position.price } });
      },

      createBond: (input) =>
        send("/bonds", "POST", {
          ...input,
          portfolioId: id,
          purchaseDate: dayToIso(input.purchaseDate),
          maturityDate: dayToIso(input.maturityDate),
          ...(input.quantity > 0 && { transaction: { quantity: input.quantity, pricePerUnit: input.purchasePrice } }),
        }),
      addBondTrade: async (bondId, input) => {
        const bond = findBond(bondId);
        const date = dayToIso(input.date);
        if (input.type === "SELL" && input.quantity > bond.quantity + 1e-9) {
          throw new Error("You can't sell more bonds than you hold.");
        }
        const holding = bondHoldingFromTrades([...(bond.transactions ?? []), { ...input, date }]);
        await send(`/bonds/${bondId}/transactions`, "POST", {
          ...input,
          date,
          bond: holding,
          soldOut: input.type === "SELL" && holding.quantity <= 1e-9,
          cash: input.type === "SELL" ? credit("GENERAL", bond.currency, input.quantity * input.pricePerUnit) : undefined,
        });
      },
      sellAllBond: async (bondId) => {
        const bond = findBond(bondId);
        const proceeds = (bond.currentValue ?? bond.purchasePrice) * bond.quantity;
        await send(`/bonds/${bondId}/sell-all`, "POST", { cash: credit("GENERAL", bond.currency, proceeds) });
      },
      deleteBond: (bondId) => send(`/bonds/${bondId}`, "DELETE"),
      updateBondTrade: async (bondId, tradeId, edit) => {
        const changed = { date: dayToIso(edit.date), quantity: edit.quantity, pricePerUnit: edit.pricePerUnit };
        const next = (findBond(bondId).transactions ?? []).map((t) => (t.id === tradeId ? { ...t, ...changed } : t));
        assertNotOversold(next);
        await send(`/bonds/transaction/${tradeId}`, "PATCH", { ...changed, bond: bondHoldingFromTrades(next) });
      },
      deleteBondTrade: async (bondId, tradeId) => {
        const next = (findBond(bondId).transactions ?? []).filter((t) => t.id !== tradeId);
        assertNotOversold(next);
        await send(`/bonds/transaction/${tradeId}`, "DELETE", { bond: bondHoldingFromTrades(next) });
      },

      createProperty: (input) =>
        send("/real-estate", "POST", {
          ...input,
          portfolioId: id,
          purchaseDate: dayToIso(input.purchaseDate),
          totalArea: input.totalArea ?? undefined,
          rooms: input.rooms ?? undefined,
        }),
      updatePropertyPrices: (propertyId, input) =>
        send(`/real-estate/${propertyId}`, "PATCH", {
          purchasePrice: input.purchasePrice,
          ...(input.currentValue != null && { currentValue: input.currentValue }),
        }),
      lend: (realEstateId, input) =>
        send("/real-estate/transaction", "POST", {
          realEstateId,
          monthlyRent: input.monthlyRent,
          startDate: dayToIso(input.startDate),
          endDate: dayToIso(input.endDate),
        }),
      updateLease: (leaseId, input) =>
        send(`/real-estate/transaction/${leaseId}`, "PATCH", {
          monthlyRent: input.monthlyRent,
          startDate: dayToIso(input.startDate),
          endDate: dayToIso(input.endDate),
        }),
      terminateLease: (lease) =>
        send(`/real-estate/transaction/${lease.id}`, "PATCH", {
          startDate: lease.startDate,
          endDate: new Date().toISOString(),
          monthlyRent: lease.monthlyRent,
        }),
      sellProperty: async (propertyId) => {
        const property = portfolio?.realEstateAssets.find((r) => r.id === propertyId);
        const proceeds = property ? property.currentValue ?? property.purchasePrice : 0;
        await send(`/real-estate/${propertyId}/sell`, "POST", { cash: credit("GENERAL", "USD", proceeds) });
      },
      deleteProperty: (propertyId) => send(`/real-estate/${propertyId}`, "DELETE"),

      createOther: (input) =>
        send("/mixed-assets", "POST", {
          portfolioId: id,
          name: input.name,
          quantity: input.quantity,
          purchasePrice: input.purchasePrice,
          purchaseDate: dayToIso(input.purchaseDate),
          ...(input.currentValue != null && { currentValue: input.currentValue }),
        }),
      updateOtherValue: (assetId, currentValue) => send(`/mixed-assets/${assetId}`, "PATCH", { currentValue }),
      sellOther: async (assetId) => {
        const asset = portfolio?.mixedAssets.find((m) => m.id === assetId);
        const proceeds = asset ? (asset.currentValue ?? asset.purchasePrice) * asset.quantity : 0;
        await send(`/mixed-assets/${assetId}/sell`, "POST", { cash: credit("GENERAL", "USD", proceeds) });
      },
      deleteOther: (assetId) => send(`/mixed-assets/${assetId}`, "DELETE"),

      createCash: (input) => send("/cash", "POST", { ...input, portfolioId: id }),
      updateCash: (cashId, input) => send(`/cash/${cashId}`, "PATCH", input),
      deleteCash: (cashId) => send(`/cash/${cashId}`, "DELETE"),
    };
  }, [portfolio, prices, error, refreshing, refresh, displayCurrency, convert, send, id]);

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) throw new Error("usePortfolio must be used within PortfolioProvider");
  return context;
}
