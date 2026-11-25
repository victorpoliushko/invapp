import { useMemo, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatCurrency, netWorthByType, totalNetWorth } from "@invapp/shared";
import { ErrorText, Field, Loading } from "../../components/ui";
import { Chips, FormActions, IconButton, Segmented, Sheet, showError, useSubmit } from "../../components/forms";
import {
  AllAssets,
  AssetType,
  BondList,
  CashList,
  OtherList,
  PositionList,
  PropertyList,
  SheetState,
} from "../../components/portfolio/AssetLists";
import { NewPositionSheet, PositionDetailsSheet, TradeSheet } from "../../components/sheets/PositionSheets";
import { BondDetailsSheet, BondTradeSheet, NewBondSheet } from "../../components/sheets/BondSheets";
import { EditPricesSheet, LendSheet, NewPropertySheet, PropertyDetailsSheet } from "../../components/sheets/RealEstateSheets";
import { CashSheet, NewOtherSheet, UpdateValueSheet } from "../../components/sheets/OtherCashSheets";
import { PortfolioProvider, usePortfolio } from "../../context/PortfolioContext";
import { useAccount } from "../../context/AccountContext";
import { CURRENCIES } from "../../lib/types";
import { colors, font, radius, space, weight } from "../../theme";

// iOS can't present a modal while another one is still animating away.
const SHEET_SWAP_MS = 450;

type Tab = "all" | "stocks" | "bonds" | "realestate" | "crypto" | "cash" | "other";

const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "stocks", label: "Stocks" },
  { value: "bonds", label: "Bonds" },
  { value: "realestate", label: "Real estate" },
  { value: "crypto", label: "Crypto" },
  { value: "cash", label: "Cash" },
  { value: "other", label: "Other" },
];

const NEW_ASSETS: { tab: Exclude<Tab, "all">; label: string; sheet: SheetState }[] = [
  { tab: "stocks", label: "Stock", sheet: { kind: "newPosition", assetType: "stock" } },
  { tab: "bonds", label: "Bond", sheet: { kind: "newBond" } },
  { tab: "realestate", label: "Real estate", sheet: { kind: "newProperty" } },
  { tab: "crypto", label: "Crypto", sheet: { kind: "newPosition", assetType: "crypto" } },
  { tab: "cash", label: "Cash", sheet: { kind: "cash" } },
  { tab: "other", label: "Other", sheet: { kind: "newOther" } },
];

export default function PortfolioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return null;
  return (
    <PortfolioProvider id={id}>
      <PortfolioDetail />
    </PortfolioProvider>
  );
}

function PortfolioDetail() {
  const { portfolio, error, refreshing, refresh, displayCurrency, setDisplayCurrency } = usePortfolio();
  const { toUsd, fromUsd } = useAccount();
  const [tab, setTab] = useState<Tab>("all");
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [choosingAsset, setChoosingAsset] = useState(false);

  const sheetOpen = useRef(false);
  sheetOpen.current = sheet != null || choosingAsset;

  const netWorth = useMemo(() => (portfolio ? totalNetWorth(netWorthByType(portfolio, toUsd)) : null), [portfolio, toUsd]);

  if (!portfolio && !error) return <Loading />;

  const close = () => setSheet(null);
  const open = (next: SheetState, fromSheet = sheetOpen.current) => {
    setSheet(null);
    setChoosingAsset(false);
    if (fromSheet && Platform.OS === "ios") setTimeout(() => setSheet(next), SHEET_SWAP_MS);
    else setSheet(next);
  };

  const renderTab = () => {
    switch (tab) {
      case "all":
        return <AllAssets open={open} />;
      case "stocks":
        return <PositionList assetType="stock" open={open} />;
      case "crypto":
        return <PositionList assetType="crypto" open={open} />;
      case "bonds":
        return <BondList open={open} />;
      case "realestate":
        return <PropertyList open={open} />;
      case "cash":
        return <CashList open={open} />;
      case "other":
        return <OtherList open={open} />;
    }
  };

  const changeCurrency = (currency: string) =>
    setDisplayCurrency(currency).catch(() => showError("Couldn't save the currency."));

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <IconButton icon="chevron-back" label="Back to portfolios" size={24} color={colors.text} onPress={() => router.back()} />
        <Text style={styles.title} numberOfLines={1}>{portfolio?.name ?? "Portfolio"}</Text>
        {portfolio ? <IconButton icon="create-outline" label="Rename portfolio" onPress={() => open({ kind: "rename" })} /> : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        keyboardShouldPersistTaps="handled"
      >
        {error ? <ErrorText>{error}</ErrorText> : null}
        {portfolio ? (
          <>
            <View style={styles.header}>
              <View style={styles.netWorth}>
                <Text style={styles.netWorthLabel}>Net worth</Text>
                <Text style={styles.netWorthTotal}>
                  {netWorth != null ? formatCurrency(fromUsd(netWorth, displayCurrency), displayCurrency) : "—"}
                </Text>
              </View>
              <Segmented options={CURRENCIES.map((c) => ({ value: c, label: c }))} value={displayCurrency} onChange={changeCurrency} />
            </View>

            <Pressable
              style={({ pressed }) => [styles.newAsset, pressed && styles.pressed]}
              onPress={() => setChoosingAsset(true)}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={colors.text} />
              <Text style={styles.newAssetText}>New Asset</Text>
            </Pressable>

            <Chips options={TABS} value={tab} onChange={setTab} />
            {renderTab()}
          </>
        ) : null}
      </ScrollView>

      {choosingAsset ? (
        <Sheet title="New Asset" onClose={() => setChoosingAsset(false)}>
          {NEW_ASSETS.map((a) => (
            <Pressable
              key={a.tab}
              style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
              onPress={() => {
                setTab(a.tab);
                open(a.sheet, true);
              }}
            >
              <Text style={styles.menuText}>{a.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          ))}
        </Sheet>
      ) : null}

      {sheet ? <ActiveSheet sheet={sheet} open={open} onClose={close} /> : null}
    </SafeAreaView>
  );
}

function ActiveSheet({ sheet, open, onClose }: { sheet: SheetState; open: (s: SheetState) => void; onClose: () => void }) {
  const { portfolio } = usePortfolio();
  if (!portfolio) return null;

  const position = (assetId: string, assetType: AssetType) =>
    (assetType === "crypto" ? portfolio.cryptoPositions : portfolio.stockPositions).find((p) => p.assetId === assetId);
  const bond = (id: string) => portfolio.bonds.find((b) => b.id === id);
  const property = (id: string) => portfolio.realEstateAssets.find((r) => r.id === id);

  switch (sheet.kind) {
    case "rename":
      return <RenameSheet onClose={onClose} />;
    case "newPosition":
      return <NewPositionSheet assetType={sheet.assetType} onClose={onClose} />;
    case "trade": {
      const p = position(sheet.assetId, sheet.assetType);
      return p ? <TradeSheet position={p} type={sheet.type} assetType={sheet.assetType} onClose={onClose} /> : null;
    }
    case "positionDetails": {
      const p = position(sheet.assetId, sheet.assetType);
      return p ? <PositionDetailsSheet position={p} assetType={sheet.assetType} onClose={onClose} /> : null;
    }
    case "newBond":
      return <NewBondSheet onClose={onClose} />;
    case "bondTrade": {
      const b = bond(sheet.id);
      return b ? <BondTradeSheet bond={b} type={sheet.type} onClose={onClose} /> : null;
    }
    case "bondDetails": {
      const b = bond(sheet.id);
      return b ? <BondDetailsSheet bond={b} onClose={onClose} /> : null;
    }
    case "newProperty":
      return <NewPropertySheet onClose={onClose} />;
    case "editPrices": {
      const r = property(sheet.id);
      return r ? <EditPricesSheet property={r} onClose={onClose} /> : null;
    }
    case "lend": {
      const r = property(sheet.id);
      const lease = r?.transactions.find((t) => t.id === sheet.leaseId);
      return r ? <LendSheet property={r} lease={lease} onClose={onClose} /> : null;
    }
    case "propertyDetails": {
      const r = property(sheet.id);
      return r ? (
        <PropertyDetailsSheet
          property={r}
          onClose={onClose}
          onEditLease={(l) => open({ kind: "lend", id: r.id, leaseId: l.id })}
        />
      ) : null;
    }
    case "newOther":
      return <NewOtherSheet onClose={onClose} />;
    case "updateValue": {
      const a = portfolio.mixedAssets.find((m) => m.id === sheet.id);
      return a ? <UpdateValueSheet asset={a} onClose={onClose} /> : null;
    }
    case "cash": {
      const entry = sheet.id ? portfolio.cash.find((c) => c.id === sheet.id) : undefined;
      return <CashSheet entry={entry} onClose={onClose} />;
    }
  }
}

function RenameSheet({ onClose }: { onClose: () => void }) {
  const { portfolio, rename } = usePortfolio();
  const [name, setName] = useState(portfolio?.name ?? "");
  const { submitting, error, run } = useSubmit(onClose);
  const canSubmit = name.trim() !== "" && name.trim() !== portfolio?.name && !submitting;
  return (
    <Sheet title="Rename portfolio" onClose={onClose}>
      <Field label="Portfolio name" value={name} onChangeText={setName} autoCapitalize="sentences" autoFocus />
      <FormActions onSubmit={() => run(() => rename(name.trim()))} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.screen },
  topBar: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  title: { flex: 1, color: colors.text, fontSize: font.heading, fontWeight: weight.bold },
  content: { padding: space.md, paddingTop: 0, gap: space.md, paddingBottom: space.lg },
  header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: space.md },
  netWorth: { gap: 2, flexShrink: 1 },
  netWorthLabel: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold, textTransform: "uppercase" },
  netWorthTotal: { color: colors.text, fontSize: font.metricLarge, fontWeight: weight.bold },
  newAsset: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  newAssetText: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
  pressed: { opacity: 0.7 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuText: { color: colors.text, fontSize: font.title },
});
