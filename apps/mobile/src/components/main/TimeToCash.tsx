import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { combinedNetWorth, computeLiquidity, formatCurrency, Holdings } from "@invapp/shared";
import { Card, Label } from "../ui";
import { useAccount } from "../../context/AccountContext";
import { colors, font, space, weight } from "../../theme";

function formatDays(days: number): string {
  if (days <= 0) return "same day";
  if (days < 30) return `${Math.round(days)} day${Math.round(days) === 1 ? "" : "s"}`;
  const months = Math.round(days / 30.4375);
  return `${months} month${months === 1 ? "" : "s"}`;
}

function formatRange(min: number, max: number): string {
  if (max <= 0) return "same day";
  if (Math.round(min) === Math.round(max)) return `~${formatDays(max)}`;
  return `~${formatDays(min)}–${formatDays(max)}`;
}

const SPEED_STOPS = [
  [76, 175, 80],
  [247, 147, 26],
  [229, 115, 115],
];

function speedColor(index: number, count: number): string {
  if (count <= 1) return `rgb(${SPEED_STOPS[0].join(", ")})`;
  const scaled = (index / (count - 1)) * (SPEED_STOPS.length - 1);
  const i = Math.min(Math.floor(scaled), SPEED_STOPS.length - 2);
  const f = scaled - i;
  const mix = SPEED_STOPS[i].map((c, k) => Math.round(c + (SPEED_STOPS[i + 1][k] - c) * f));
  return `rgb(${mix.join(", ")})`;
}

const ROWS: { key: "cash" | "stocks" | "bonds" | "crypto"; label: string }[] = [
  { key: "cash", label: "Cash" },
  { key: "stocks", label: "Stocks" },
  { key: "bonds", label: "Bonds" },
  { key: "crypto", label: "Crypto" },
];

export function TimeToCash({ portfolios }: { portfolios: Holdings[] }) {
  const { account, toUsd, fromUsd } = useAccount();
  const currency = account?.defaultCurrency ?? "USD";
  const liquidity = useMemo(() => computeLiquidity(portfolios, toUsd), [portfolios, toUsd]);
  const netWorth = useMemo(() => combinedNetWorth(portfolios, toUsd).total, [portfolios, toUsd]);

  const realEstate = liquidity.byType.realEstate;
  const rows = [
    ...ROWS.map((r) => ({ ...r, line: liquidity.byType[r.key], isRealEstate: false })),
    { key: "realEstate", label: "Real estate", line: realEstate, isRealEstate: true },
  ]
    .filter((r) => r.line.amount > 0)
    .sort((a, b) => a.line.minDays - b.line.minDays || a.line.maxDays - b.line.maxDays);

  if (rows.length === 0) return null;

  return (
    <Card>
      <Label>Time to cash</Label>
      {rows.map((r, i) => (
        <View key={r.key} style={styles.row}>
          <View style={styles.left}>
            <Text style={styles.label}>{r.label}</Text>
            <Text style={[styles.range, { color: speedColor(i, rows.length) }]}>
              {formatRange(r.line.minDays, r.line.maxDays)}
            </Text>
            {r.isRealEstate ? (
              <Text style={styles.alt}>Full value: {formatRange(realEstate.full.minDays, realEstate.full.maxDays)}</Text>
            ) : null}
          </View>
          <View style={styles.right}>
            <Text style={styles.amount}>{formatCurrency(fromUsd(r.line.amount, currency), currency)}</Text>
            {netWorth > 0 ? <Text style={styles.pct}>{((r.line.amount / netWorth) * 100).toFixed(1)}%</Text> : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  left: { flex: 1, gap: 2 },
  right: { alignItems: "flex-end", gap: 2 },
  label: { color: colors.text, fontSize: font.body, fontWeight: weight.medium },
  range: { fontSize: font.copy, fontWeight: weight.semiBold },
  alt: { color: colors.textTertiary, fontSize: font.label },
  amount: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  pct: { color: colors.textSecondary, fontSize: font.label },
});
