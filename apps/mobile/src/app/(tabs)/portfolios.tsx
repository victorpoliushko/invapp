import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  formatCurrency,
  Mover,
  netWorthByType,
  portfolioReturns,
  ReturnPeriod,
  signedCurrency,
  signedPct,
  topMovers,
  totalNetWorth,
} from "@invapp/shared";
import { Button, ErrorText, Field, Loading, Title } from "../../components/ui";
import { confirm, FormActions, IconButton, NumberField, Segmented, Sheet, useSubmit } from "../../components/forms";
import { gainColor } from "../../components/AssetCard";
import { useAccount } from "../../context/AccountContext";
import { Portfolio, usePortfolios } from "../../hooks/usePortfolios";
import { parseNumber } from "../../lib/format";
import { CURRENCIES } from "../../lib/types";
import { colors, font, radius, space, weight } from "../../theme";

const TYPE_LABEL: Record<string, string> = {
  CRYPTOCURRENCY: "Crypto",
  Stock: "Stock",
  ETF: "ETF",
  BOND: "Bond",
  REAL_ESTATE: "Real estate",
  MUTUALFUND: "Fund",
  COMMODITY: "Commodity",
  PRECIOUS_METAL: "Metal",
  PRIVATE_EQUITY: "PE",
  CASH: "Cash",
  MIXED_ASSET: "Other",
};

const PERIODS: { value: ReturnPeriod; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "year", label: "Last year" },
  { value: "month", label: "This month" },
];

export default function PortfoliosScreen() {
  const { portfolios, error, refreshing, refresh, create, rename, setDisplayCurrency, remove } = usePortfolios();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Portfolio | null>(null);

  if (!portfolios && !error) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <Title>Portfolios</Title>
          <Pressable style={({ pressed }) => [styles.newButton, pressed && styles.pressed]} onPress={() => setCreating(true)}>
            <Ionicons name="add" size={16} color={colors.text} />
            <Text style={styles.newText}>New</Text>
          </Pressable>
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {portfolios?.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.empty}>No portfolios yet.</Text>
            <Button title="Create a portfolio" onPress={() => setCreating(true)} />
          </View>
        ) : null}
        {portfolios?.map((p) => (
          <PortfolioCard
            key={p.id}
            portfolio={p}
            onEdit={() => setEditing(p)}
            onCurrency={(c) => setDisplayCurrency(p.id, c).catch(() => {})}
          />
        ))}
      </ScrollView>

      {creating ? <NewPortfolioSheet onSave={create} onClose={() => setCreating(false)} /> : null}
      {editing ? (
        <EditPortfolioSheet
          portfolio={editing}
          onSave={(name) => rename(editing.id, name)}
          onDelete={() => remove(editing.id)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

function PortfolioCard({
  portfolio,
  onEdit,
  onCurrency,
}: {
  portfolio: Portfolio;
  onEdit: () => void;
  onCurrency: (currency: string) => void;
}) {
  const { account, toUsd, fromUsd } = useAccount();
  const [period, setPeriod] = useState<ReturnPeriod>("all");
  const currency = portfolio.displayCurrency ?? account?.defaultCurrency ?? "USD";
  const money = (usd: number) => formatCurrency(fromUsd(usd, currency), currency);

  const summary = useMemo(
    () => ({
      netWorth: totalNetWorth(netWorthByType(portfolio, toUsd)),
      returns: portfolioReturns(portfolio, period, toUsd),
      movers: topMovers(portfolio, period, toUsd),
    }),
    [portfolio, period, toUsd],
  );

  return (
    <Pressable
      onPress={() => router.push(`/portfolio/${portfolio.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="link"
    >
      <View style={styles.cardTop}>
        <View style={styles.cardName}>
          <Text style={styles.name} numberOfLines={1}>{portfolio.name}</Text>
          {portfolio.goal != null ? <Text style={styles.goal}>Goal {portfolio.goal}%</Text> : null}
        </View>
        <IconButton icon="create-outline" label={`Edit ${portfolio.name}`} onPress={onEdit} />
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.total}>{money(summary.netWorth)}</Text>
        {summary.returns.pctReturn != null ? (
          <Text style={[styles.returnPct, { color: gainColor(summary.returns.pctReturn) }]}>
            {signedPct(summary.returns.pctReturn)}
            {summary.returns.dollarReturn != null ? (
              <Text style={styles.returnDollar}> ({money(summary.returns.dollarReturn)})</Text>
            ) : null}
          </Text>
        ) : null}
      </View>

      <View style={styles.controls}>
        <Segmented options={PERIODS} value={period} onChange={setPeriod} />
        <Segmented options={CURRENCIES.map((c) => ({ value: c, label: c }))} value={currency} onChange={onCurrency} />
      </View>

      <MoverGroup title="Top performers" movers={summary.movers.topPerformers} currency={currency} />
      <MoverGroup title="Losers" movers={summary.movers.topLosers} currency={currency} />
    </Pressable>
  );
}

function MoverGroup({ title, movers, currency }: { title: string; movers: Mover[]; currency: string }) {
  const { fromUsd } = useAccount();
  return (
    <View style={styles.movers}>
      <Text style={styles.moversTitle}>{title}</Text>
      {movers.map((m) => (
        <View key={`${m.type}-${m.label}`} style={styles.mover}>
          <View style={styles.moverMeta}>
            <Text style={styles.moverName} numberOfLines={1}>{m.label}</Text>
            <Text style={styles.moverType}>{TYPE_LABEL[m.type] ?? m.type}</Text>
          </View>
          <View style={styles.moverValue}>
            <Text style={[styles.moverPct, { color: gainColor(m.pct) }]}>{signedPct(m.pct)}</Text>
            <Text style={styles.moverType}>{signedCurrency(fromUsd(m.dollarReturn, currency), currency)}</Text>
          </View>
        </View>
      ))}
      {movers.length === 0 ? <Text style={styles.moverType}>No price data yet</Text> : null}
    </View>
  );
}

function NewPortfolioSheet({ onSave, onClose }: { onSave: (name: string, goal?: number) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const { submitting, error, run } = useSubmit(onClose, "Couldn't create the portfolio. Please try again.");
  return (
    <Sheet title="New Portfolio" onClose={onClose}>
      <Field label="Portfolio name" value={name} onChangeText={setName} autoCapitalize="sentences" autoFocus />
      <NumberField label="Annual goal % (optional)" value={goal} onChangeText={setGoal} />
      <FormActions
        onSubmit={() => run(() => onSave(name.trim(), goal !== "" ? parseNumber(goal) : undefined))}
        canSubmit={name.trim() !== "" && !submitting}
        submitting={submitting}
        error={error}
      />
    </Sheet>
  );
}

function EditPortfolioSheet({
  portfolio,
  onSave,
  onDelete,
  onClose,
}: {
  portfolio: Portfolio;
  onSave: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(portfolio.name);
  const { submitting, error, run } = useSubmit(onClose);

  const remove = async () => {
    const ok = await confirm(`Delete ${portfolio.name}?`, "The portfolio and everything in it will be removed.", "Delete");
    if (ok) run(onDelete);
  };

  return (
    <Sheet title="Edit Portfolio" onClose={onClose}>
      <Field label="Portfolio name" value={name} onChangeText={setName} autoCapitalize="sentences" autoFocus />
      <FormActions
        onSubmit={() => run(() => onSave(name.trim()))}
        canSubmit={name.trim() !== "" && name.trim() !== portfolio.name && !submitting}
        submitting={submitting}
        error={error}
        extra={<Button title="Delete portfolio" variant="danger" onPress={remove} disabled={submitting} />}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.screen },
  content: { padding: space.md, gap: space.md },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  newText: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  pressed: { opacity: 0.8 },
  emptyBox: { gap: space.md },
  empty: { color: colors.textSecondary, fontSize: font.body },
  card: {
    backgroundColor: colors.subtle,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.md,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  cardName: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm },
  name: { color: colors.text, fontSize: font.title, fontWeight: weight.semiBold, flexShrink: 1 },
  goal: { color: colors.textSecondary, fontSize: font.label },
  totalRow: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: space.sm },
  total: { color: colors.text, fontSize: font.metric, fontWeight: weight.bold },
  returnPct: { fontSize: font.body, fontWeight: weight.semiBold },
  returnDollar: { color: colors.textSecondary, fontWeight: weight.regular },
  controls: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm },
  movers: { gap: 6 },
  moversTitle: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold, textTransform: "uppercase" },
  mover: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  moverMeta: { flex: 1, gap: 1 },
  moverName: { color: colors.text, fontSize: font.body, fontWeight: weight.medium },
  moverType: { color: colors.textSecondary, fontSize: font.label },
  moverValue: { alignItems: "flex-end", gap: 1 },
  moverPct: { fontSize: font.body, fontWeight: weight.semiBold },
});
