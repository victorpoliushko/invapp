import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { formatCurrency, signedCurrency, signedPct } from "@invapp/shared";
import { Card, Label } from "../ui";
import { gainColor } from "../AssetCard";
import { useAccount } from "../../context/AccountContext";
import { secureFetch } from "../../lib/api";
import { colors, font, space, weight } from "../../theme";

type MarketQuote = { symbol: string; title: string; price: number; change: number; changePct: number };

const REFRESH_MS = 60 * 1000;

// S&P 500, Dow 30 and Bitcoin, refreshed every minute while Main is on screen.
export function MarketData() {
  const { account, fromUsd } = useAccount();
  const currency = account?.defaultCurrency ?? "USD";
  const [quotes, setQuotes] = useState<MarketQuote[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const load = () =>
        secureFetch("/assets/market-summary", { skipDecrypt: true })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: MarketQuote[] | null) => {
            if (!cancelled && data) setQuotes(data);
          })
          .catch(() => {});
      load();
      const timer = setInterval(load, REFRESH_MS);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }, []),
  );

  return (
    <Card>
      <Label>Market data</Label>
      {quotes === null ? <Text style={styles.status}>Loading market data…</Text> : null}
      {quotes?.length === 0 ? <Text style={styles.status}>Market data is unavailable right now.</Text> : null}
      {quotes?.map((q) => (
        <View key={q.symbol} style={styles.row}>
          <View style={styles.name}>
            <Text style={styles.title}>{q.title}</Text>
            <Text style={styles.symbol}>{q.symbol}</Text>
          </View>
          <View style={styles.values}>
            <Text style={styles.price}>{formatCurrency(fromUsd(q.price, currency), currency, 2)}</Text>
            <Text style={[styles.change, { color: gainColor(q.changePct) }]}>
              {signedPct(q.changePct, 2)} · {signedCurrency(fromUsd(q.change, currency), currency, 2)}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  status: { color: colors.textSecondary, fontSize: font.body },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  name: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: font.body, fontWeight: weight.medium },
  symbol: { color: colors.textTertiary, fontSize: font.label },
  values: { alignItems: "flex-end", gap: 2 },
  price: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold, fontVariant: ["tabular-nums"] },
  change: { fontSize: font.label, fontVariant: ["tabular-nums"] },
});
