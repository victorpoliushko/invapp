import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "./ui";
import { colors, font, radius, space, weight } from "../theme";

export type Metric = { label: string; value: string; color?: string };

export function AssetCard({
  title,
  badge,
  subtitle,
  headerRight,
  metrics,
  actions,
}: {
  title: string;
  badge?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  metrics?: Metric[];
  actions?: { title: string; onPress: () => void; variant?: "primary" | "secondary"; disabled?: boolean }[];
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {badge ? <Text style={styles.badge}>{badge}</Text> : null}
          </View>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>

      {metrics && metrics.length > 0 ? (
        <View style={styles.metrics}>
          {metrics.map((m, i) => (
            <View key={`${m.label}-${i}`} style={[styles.metric, i % 2 === 1 && styles.metricEnd]}>
              <Text style={styles.metricLabel}>{m.label}</Text>
              <Text style={[styles.metricValue, m.color ? { color: m.color } : null]}>{m.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {actions && actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((a) => (
            <View key={a.title} style={styles.action}>
              <Button title={a.title} onPress={a.onPress} variant={a.variant ?? "primary"} disabled={a.disabled} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function EmptyText({ children }: { children: ReactNode }) {
  return <Text style={styles.empty}>{children}</Text>;
}

export function DetailRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export function HistoryTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: { key: string; cells: { text: string; color?: string }[]; right?: ReactNode }[];
}) {
  return (
    <View style={styles.table}>
      <View style={styles.tableRow}>
        {columns.map((c) => (
          <Text key={c} style={[styles.tableCell, styles.tableHead]}>{c}</Text>
        ))}
        {rows.some((r) => r.right) ? <View style={styles.tableRight} /> : null}
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.tableRow}>
          {r.cells.map((c, i) => (
            <Text key={i} style={[styles.tableCell, c.color ? { color: c.color } : null]}>{c.text}</Text>
          ))}
          {rows.some((x) => x.right) ? <View style={styles.tableRight}>{r.right}</View> : null}
        </View>
      ))}
      {rows.length === 0 ? <Text style={styles.empty}>No history yet.</Text> : null}
    </View>
  );
}

export const gainColor = (value: number) => (value >= 0 ? colors.success : colors.danger);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.subtle,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.md,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  headerText: { flex: 1, gap: 2 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: space.sm },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { color: colors.text, fontSize: font.titleSmall, fontWeight: weight.bold, flexShrink: 1 },
  badge: {
    color: colors.textSecondary,
    fontSize: font.caption,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: "hidden",
  },
  subtitle: { color: colors.textSecondary, fontSize: font.label },
  metrics: { flexDirection: "row", flexWrap: "wrap", rowGap: space.sm },
  metric: { width: "50%", gap: 2 },
  metricEnd: { alignItems: "flex-end" },
  metricLabel: { color: colors.textSecondary, fontSize: font.label },
  metricValue: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  actions: { flexDirection: "row", gap: space.sm },
  action: { flex: 1 },
  empty: { color: colors.textSecondary, fontSize: font.body },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  detailLabel: { color: colors.textSecondary, fontSize: font.body },
  detailValue: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  table: { gap: space.sm },
  tableRow: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 28 },
  tableCell: { flex: 1, color: colors.text, fontSize: font.copy },
  tableHead: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold },
  tableRight: { width: 28, alignItems: "flex-end" },
});
