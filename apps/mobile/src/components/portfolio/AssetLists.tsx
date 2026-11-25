import { ReactNode, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatCurrency, signedPct, unitPrice } from "@invapp/shared";
import { AssetCard, EmptyText, gainColor } from "../AssetCard";
import { confirm, IconButton, showError } from "../forms";
import { usePortfolio } from "../../context/PortfolioContext";
import { useAccount } from "../../context/AccountContext";
import { shortDate } from "../../lib/format";
import { activeLease, lastTradeDate, pctChange, positionReturn, realEstateStats, totalPosition } from "../../lib/metrics";
import { Bond, Cash, FREQUENCY_LABEL, MixedAsset, Position, REAL_ESTATE_LABEL, RealEstate } from "../../lib/types";
import { colors, font, radius, space, weight } from "../../theme";

export type AssetType = "stock" | "crypto";

export type SheetState =
  | { kind: "newPosition"; assetType: AssetType }
  | { kind: "trade"; assetId: string; assetType: AssetType; type: "BUY" | "SELL" }
  | { kind: "positionDetails"; assetId: string; assetType: AssetType }
  | { kind: "newBond" }
  | { kind: "bondTrade"; id: string; type: "BUY" | "SELL" }
  | { kind: "bondDetails"; id: string }
  | { kind: "newProperty" }
  | { kind: "editPrices"; id: string }
  | { kind: "lend"; id: string; leaseId?: string }
  | { kind: "propertyDetails"; id: string }
  | { kind: "newOther" }
  | { kind: "updateValue"; id: string }
  | { kind: "cash"; id?: string }
  | { kind: "rename" };

type Open = (sheet: SheetState) => void;

async function runAction(action: () => Promise<void>) {
  try {
    await action();
  } catch {
    showError("Couldn't complete that. Please try again.");
  }
}

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        style={styles.searchInput}
        placeholder="Search"
        placeholderTextColor={colors.textTertiary}
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
    </View>
  );
}

function List({
  items,
  empty,
  query,
  onQuery,
}: {
  items: { key: string; node: ReactNode }[];
  empty: string;
  query?: string;
  onQuery?: (v: string) => void;
}) {
  return (
    <View style={styles.list}>
      {onQuery ? <SearchBox value={query ?? ""} onChange={onQuery} /> : null}
      {items.map((i) => (
        <View key={i.key}>{i.node}</View>
      ))}
      {items.length === 0 ? <EmptyText>{query ? "No matches" : empty}</EmptyText> : null}
    </View>
  );
}

export function PositionCard({ position, assetType, open }: { position: Position; assetType: AssetType; open: Open }) {
  const { money, signedMoney, livePrice } = usePortfolio();
  const current = livePrice(position);
  const change = pctChange(position, current);
  const ret = positionReturn(position, current);
  const total = totalPosition(position);
  const last = lastTradeDate(position);

  return (
    <AssetCard
      title={position.asset.ticker}
      subtitle={last ? `Last trade ${shortDate(last)}` : undefined}
      headerRight={
        <IconButton
          icon="eye-outline"
          label={`${position.asset.ticker} details`}
          onPress={() => open({ kind: "positionDetails", assetId: position.assetId, assetType })}
        />
      }
      metrics={[
        { label: "Avg price", value: position.price != null ? money(position.price, "USD", 2) : "—" },
        {
          label: "Change",
          value: change != null ? signedPct(change, 2) : "—",
          color: change != null ? gainColor(change) : undefined,
        },
        { label: "Total position", value: total > 0 ? money(total) : "—" },
        { label: "Total return", value: ret != null ? signedMoney(ret) : "—", color: ret != null ? gainColor(ret) : undefined },
      ]}
      actions={[
        { title: "Buy", onPress: () => open({ kind: "trade", assetId: position.assetId, assetType, type: "BUY" }) },
        {
          title: "Sell",
          variant: "secondary",
          disabled: position.quantity <= 0,
          onPress: () => open({ kind: "trade", assetId: position.assetId, assetType, type: "SELL" }),
        },
      ]}
    />
  );
}

export function BondCard({ bond, open }: { bond: Bond; open: Open }) {
  const { money } = usePortfolio();
  const total = bond.purchasePrice * bond.quantity;
  const income = bond.faceValue * (bond.couponRate / 100) * bond.quantity;
  return (
    <AssetCard
      title={bond.isin}
      badge={FREQUENCY_LABEL[bond.couponFrequency]}
      subtitle={bond.name}
      headerRight={<IconButton icon="eye-outline" label={`${bond.isin} details`} onPress={() => open({ kind: "bondDetails", id: bond.id })} />}
      metrics={[
        { label: "Total position", value: total > 0 ? money(total, bond.currency) : "—" },
        { label: "Coupon", value: `${bond.couponRate}%`, color: colors.success },
        { label: "Maturity date", value: bond.maturityDate ? shortDate(bond.maturityDate) : "—" },
        { label: "Annual income", value: income > 0 ? money(income, bond.currency) : "—", color: colors.success },
      ]}
      actions={[
        { title: "Buy", onPress: () => open({ kind: "bondTrade", id: bond.id, type: "BUY" }) },
        { title: "Sell", variant: "secondary", disabled: bond.quantity <= 0, onPress: () => open({ kind: "bondTrade", id: bond.id, type: "SELL" }) },
      ]}
    />
  );
}

export function PropertyCard({ property, open }: { property: RealEstate; open: Open }) {
  const { money, signedMoney, terminateLease, sellProperty } = usePortfolio();
  const { annualNet, annualNetPct, totalReturn } = realEstateStats(property);
  const lease = activeLease(property);
  const returnPct = property.purchasePrice > 0 ? (totalReturn / property.purchasePrice) * 100 : null;

  const terminate = async () => {
    if (!lease) return;
    if (await confirm("Confirm termination", "Are you sure you want to terminate lending?", "Terminate")) {
      runAction(() => terminateLease(lease));
    }
  };

  const sell = async () => {
    if (await confirm(`Sell ${property.name}?`, "The property is sold at its current value and the money goes to Cash.", "Sell")) {
      runAction(() => sellProperty(property.id));
    }
  };

  return (
    <AssetCard
      title={property.name}
      subtitle={`${REAL_ESTATE_LABEL[property.type] ?? property.type}${lease ? ` · Leased until ${shortDate(lease.endDate)}` : ""}`}
      headerRight={
        <>
          <IconButton icon="create-outline" label={`Edit ${property.name}`} onPress={() => open({ kind: "editPrices", id: property.id })} />
          <IconButton icon="eye-outline" label={`${property.name} details`} onPress={() => open({ kind: "propertyDetails", id: property.id })} />
        </>
      }
      metrics={[
        { label: "Buying price", value: money(property.purchasePrice) },
        { label: "Current price", value: property.currentValue != null ? money(property.currentValue) : "—" },
        { label: "Annual net income", value: `${money(annualNet)} (${signedPct(annualNetPct, 1)})`, color: colors.success },
        {
          label: "Total return",
          value: `${signedMoney(totalReturn)}${returnPct != null ? ` (${signedPct(returnPct, 1)})` : ""}`,
          color: gainColor(totalReturn),
        },
      ]}
      actions={[
        lease
          ? { title: "Terminate", onPress: terminate }
          : { title: "Lend", onPress: () => open({ kind: "lend", id: property.id }) },
        { title: "Sell", variant: "secondary", onPress: sell },
      ]}
    />
  );
}

export function OtherCard({ asset, open }: { asset: MixedAsset; open: Open }) {
  const { money, sellOther } = usePortfolio();
  const cost = asset.purchasePrice * asset.quantity;
  const current = asset.currentValue != null ? asset.currentValue * asset.quantity : null;
  const pct = current != null && cost > 0 ? ((current - cost) / cost) * 100 : null;

  const sell = async () => {
    if (await confirm(`Sell ${asset.name}?`, "The asset is sold at its current value and the money goes to Cash.", "Sell")) {
      runAction(() => sellOther(asset.id));
    }
  };

  return (
    <AssetCard
      title={asset.name}
      subtitle={`Bought ${shortDate(asset.purchaseDate)}`}
      metrics={[
        { label: "Quantity", value: String(asset.quantity) },
        { label: "Total position", value: money(current ?? cost) },
        { label: "Buying price", value: money(asset.purchasePrice, "USD", 2) },
        { label: "Return", value: pct != null ? signedPct(pct, 2) : "—", color: pct != null ? gainColor(pct) : undefined },
      ]}
      actions={[
        { title: "Update value", onPress: () => open({ kind: "updateValue", id: asset.id }) },
        { title: "Sell", variant: "secondary", onPress: sell },
      ]}
    />
  );
}

export function CashCard({ entry, open }: { entry: Cash; open: Open }) {
  const { convert } = useAccount();
  const { displayCurrency } = usePortfolio();
  const digital = entry.category === "STOCK" || entry.category === "CRYPTO";
  const title = digital ? "Digital cash" : entry.name ?? entry.currency;
  const subtitle = digital ? `From sales · ${entry.currency}` : entry.name ? entry.currency : undefined;
  return (
    <View style={styles.cashCard}>
      <View style={styles.cashText}>
        <Text style={styles.cashTitle}>{title}</Text>
        {subtitle ? <Text style={styles.cashSubtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.cashAmounts}>
        <Text style={styles.cashAmount}>{formatCurrency(entry.amount, entry.currency, 2)}</Text>
        {entry.currency !== displayCurrency ? (
          <Text style={styles.cashConverted}>
            ≈ {formatCurrency(convert(entry.amount, entry.currency, displayCurrency), displayCurrency, 2)}
          </Text>
        ) : null}
      </View>
      <IconButton icon="create-outline" label={`Edit ${title}`} onPress={() => open({ kind: "cash", id: entry.id })} />
    </View>
  );
}

function useQuery() {
  const [query, setQuery] = useState("");
  return { query, setQuery, q: query.trim().toLowerCase() };
}

export function PositionList({ assetType, open }: { assetType: AssetType; open: Open }) {
  const { portfolio } = usePortfolio();
  const { query, setQuery, q } = useQuery();
  const all = (assetType === "crypto" ? portfolio?.cryptoPositions : portfolio?.stockPositions) ?? [];
  const items = all
    .filter((p) => !q || p.asset.ticker.toLowerCase().includes(q) || p.asset.name?.toLowerCase().includes(q))
    .sort((a, b) => totalPosition(b) - totalPosition(a))
    .map((p) => ({ key: p.assetId, node: <PositionCard position={p} assetType={assetType} open={open} /> }));
  const digital = (portfolio?.cash ?? []).filter((c) => c.category === (assetType === "crypto" ? "CRYPTO" : "STOCK"));
  return (
    <List
      items={[...digital.map((c) => ({ key: `cash-${c.id}`, node: <CashCard entry={c} open={open} /> })), ...items]}
      empty={`No ${assetType === "crypto" ? "crypto" : "stocks"} yet — add one with New Asset.`}
      query={query}
      onQuery={setQuery}
    />
  );
}

export function BondList({ open }: { open: Open }) {
  const { portfolio } = usePortfolio();
  const { query, setQuery, q } = useQuery();
  const items = (portfolio?.bonds ?? [])
    .filter((b) => !q || b.isin.toLowerCase().includes(q) || b.name.toLowerCase().includes(q))
    .sort((a, b) => b.purchasePrice * b.quantity - a.purchasePrice * a.quantity)
    .map((b) => ({ key: b.id, node: <BondCard bond={b} open={open} /> }));
  return <List items={items} empty="No bonds yet — add one with New Asset." query={query} onQuery={setQuery} />;
}

export function PropertyList({ open }: { open: Open }) {
  const { portfolio } = usePortfolio();
  const { query, setQuery, q } = useQuery();
  const items = (portfolio?.realEstateAssets ?? [])
    .filter((p) => !q || p.name.toLowerCase().includes(q) || (REAL_ESTATE_LABEL[p.type] ?? p.type).toLowerCase().includes(q))
    .map((p) => ({ key: p.id, node: <PropertyCard property={p} open={open} /> }));
  return <List items={items} empty="No real estate yet — add some with New Asset." query={query} onQuery={setQuery} />;
}

export function OtherList({ open }: { open: Open }) {
  const { portfolio } = usePortfolio();
  const { query, setQuery, q } = useQuery();
  const items = (portfolio?.mixedAssets ?? [])
    .filter((a) => !q || a.name.toLowerCase().includes(q))
    .map((a) => ({ key: a.id, node: <OtherCard asset={a} open={open} /> }));
  return <List items={items} empty="There are no assets yet." query={query} onQuery={setQuery} />;
}

export function CashList({ open }: { open: Open }) {
  const { portfolio, displayCurrency } = usePortfolio();
  const { convert } = useAccount();
  const entries = (portfolio?.cash ?? []).filter((c) => (c.category ?? "GENERAL") === "GENERAL");
  const total = entries.reduce((sum, e) => sum + convert(e.amount, e.currency, displayCurrency), 0);
  return (
    <View style={styles.list}>
      {entries.length > 0 ? (
        <View style={styles.cashTotal}>
          <Text style={styles.cashSubtitle}>Total cash</Text>
          <Text style={styles.cashTotalValue}>{formatCurrency(total, displayCurrency, 2)}</Text>
        </View>
      ) : null}
      {entries.map((e) => (
        <CashCard key={e.id} entry={e} open={open} />
      ))}
      {entries.length === 0 ? <EmptyText>No cash yet — add some with New Asset.</EmptyText> : null}
    </View>
  );
}

export function AllAssets({ open }: { open: Open }) {
  const { portfolio, livePrice, displayCurrency } = usePortfolio();
  const { convert } = useAccount();
  if (!portfolio) return null;

  const holdings: { key: string; amount: number; currency: string; node: ReactNode }[] = [
    ...portfolio.stockPositions.map((p) => ({
      key: `s-${p.assetId}`,
      amount: unitPrice(livePrice(p), p.price) * p.quantity,
      currency: "USD",
      node: <PositionCard position={p} assetType="stock" open={open} />,
    })),
    ...portfolio.cryptoPositions.map((p) => ({
      key: `c-${p.assetId}`,
      amount: unitPrice(livePrice(p), p.price) * p.quantity,
      currency: "USD",
      node: <PositionCard position={p} assetType="crypto" open={open} />,
    })),
    ...portfolio.bonds.map((b) => ({
      key: `b-${b.id}`,
      amount: (b.currentValue ?? b.purchasePrice) * b.quantity,
      currency: b.currency,
      node: <BondCard bond={b} open={open} />,
    })),
    ...portfolio.realEstateAssets.map((r) => ({
      key: `r-${r.id}`,
      amount: r.currentValue ?? r.purchasePrice,
      currency: "USD",
      node: <PropertyCard property={r} open={open} />,
    })),
    ...portfolio.mixedAssets.map((o) => ({
      key: `o-${o.id}`,
      amount: (o.currentValue ?? o.purchasePrice) * o.quantity,
      currency: "USD",
      node: <OtherCard asset={o} open={open} />,
    })),
    ...portfolio.cash.map((c) => ({
      key: `cash-${c.id}`,
      amount: c.amount,
      currency: c.currency,
      node: <CashCard entry={c} open={open} />,
    })),
  ].sort((a, b) => convert(b.amount, b.currency, displayCurrency) - convert(a.amount, a.currency, displayCurrency));

  return <List items={holdings} empty="There are no assets yet — add one with New Asset." />;
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.subtle,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: font.body, paddingVertical: 10 },
  cashCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.subtle,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  cashText: { flex: 1, gap: 2 },
  cashTitle: { color: colors.text, fontSize: font.titleSmall, fontWeight: weight.bold },
  cashSubtitle: { color: colors.textSecondary, fontSize: font.label },
  cashAmounts: { alignItems: "flex-end", gap: 2 },
  cashAmount: { color: colors.text, fontSize: font.title, fontWeight: weight.semiBold },
  cashConverted: { color: colors.textSecondary, fontSize: font.label },
  cashTotal: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cashTotalValue: { color: colors.text, fontSize: font.headingSmall, fontWeight: weight.bold },
});
