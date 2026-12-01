import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { combinedNetWorth, formatCurrency, NetWorthByType } from "@invapp/shared";
import { Card, ErrorText, Label, Loading } from "../../components/ui";
import { useAccount } from "../../context/AccountContext";
import { usePortfolios } from "../../hooks/usePortfolios";
import { Projection } from "../../components/main/Projection";
import { TimeToCash } from "../../components/main/TimeToCash";
import { MarketData } from "../../components/main/MarketData";
import { MarketNews } from "../../components/main/MarketNews";
import { colors, font, radius, space, weight } from "../../theme";

const ASSET_CLASSES: { key: keyof NetWorthByType; label: string; color: string }[] = [
  { key: "cash", label: "Cash", color: colors.cash },
  { key: "stocks", label: "Stocks", color: colors.green },
  { key: "crypto", label: "Crypto", color: colors.orange },
  { key: "bonds", label: "Bonds", color: colors.blue },
  { key: "realEstate", label: "Real estate", color: colors.purple },
  { key: "mixedAssets", label: "Other", color: colors.grey },
];

export default function MainScreen() {
  const { account, toUsd, fromUsd } = useAccount();
  const { portfolios, error, refreshing, refresh } = usePortfolios();
  const currency = account?.defaultCurrency ?? "USD";

  const netWorth = useMemo(() => (portfolios ? combinedNetWorth(portfolios, toUsd) : null), [portfolios, toUsd]);

  if (!portfolios && !error) return <Loading />;

  const money = (usd: number) => formatCurrency(fromUsd(usd, currency), currency);
  const segments = netWorth
    ? ASSET_CLASSES.map((c) => ({ ...c, value: netWorth.byType[c.key] ?? 0 }))
        .filter((c) => c.value > 0)
        .map((c) => ({ ...c, pct: netWorth.total > 0 ? (c.value / netWorth.total) * 100 : 0 }))
    : [];

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      >
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Card>
          <Label>Net worth</Label>
          <Text style={styles.total}>{money(netWorth?.total ?? 0)}</Text>
          {segments.length > 0 ? (
            <View style={styles.bar}>
              {segments.map((s) => (
                <View key={s.key} style={{ flex: s.pct, backgroundColor: s.color }} />
              ))}
            </View>
          ) : (
            <Text style={styles.empty}>Add assets to a portfolio to see your net worth.</Text>
          )}
          {segments.map((s) => (
            <View key={s.key} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: s.color }]} />
              <Text style={styles.rowLabel}>{s.label}</Text>
              <Text style={styles.rowValue}>{money(s.value)}</Text>
              <Text style={styles.rowPct}>{s.pct.toFixed(1)}%</Text>
            </View>
          ))}
        </Card>
        {portfolios ? <Projection portfolios={portfolios} /> : null}
        {portfolios ? <TimeToCash portfolios={portfolios} /> : null}
        <MarketData />
        <MarketNews />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.screen },
  content: { padding: space.md, gap: space.md },
  total: { color: colors.text, fontSize: font.metricLarge, fontWeight: weight.bold },
  bar: { flexDirection: "row", height: 10, borderRadius: radius.pill, overflow: "hidden", gap: 2 },
  empty: { color: colors.textSecondary, fontSize: font.body },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowLabel: { flex: 1, color: colors.text, fontSize: font.body, fontWeight: weight.medium },
  rowValue: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold, fontVariant: ["tabular-nums"] },
  rowPct: { width: 52, textAlign: "right", color: colors.textSecondary, fontSize: font.copy },
});
