import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatCurrency } from "@invapp/shared";
import { Button, Field, TextLink } from "../ui";
import { confirm, DateField, FormActions, NumberField, Sheet, showError, useSubmit } from "../forms";
import { DetailRow, HistoryTable } from "../AssetCard";
import { usePortfolio } from "../../context/PortfolioContext";
import { secureFetch } from "../../lib/api";
import { formatQuantity, parseNumber, shortDate, today } from "../../lib/format";
import { Position } from "../../lib/types";
import { colors, font, radius, space, weight } from "../../theme";

type AssetType = "stock" | "crypto";
type Suggestion = { key: string; symbol: string; name: string; coingeckoId: string | null };

function useAssetSearch(term: string, assetType: AssetType, enabled: boolean) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  useEffect(() => {
    if (!enabled || !term.trim()) {
      setSuggestions([]);
      return;
    }
    const path = assetType === "crypto" ? "/assets/search-crypto" : "/assets/search";
    const timer = setTimeout(async () => {
      try {
        const res = await secureFetch(`${path}?q=${encodeURIComponent(term.trim())}`, { skipDecrypt: true });
        if (!res.ok) return;
        const data: ({ id: string; symbol: string; name: string } | { assetSymbol: string; name: string })[] = await res.json();
        setSuggestions(
          data.slice(0, 5).map((s) =>
            "id" in s
              ? { key: s.id, symbol: s.symbol, name: s.name, coingeckoId: s.id }
              : { key: s.assetSymbol, symbol: s.assetSymbol, name: s.name, coingeckoId: null },
          ),
        );
      } catch {
        setSuggestions([]);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [term, assetType, enabled]);

  return { suggestions, clear: () => setSuggestions([]) };
}

export function NewPositionSheet({ assetType, onClose }: { assetType: AssetType; onClose: () => void }) {
  const { addTrade } = usePortfolio();
  const [name, setName] = useState("");
  const [searching, setSearching] = useState(true);
  const [coingeckoId, setCoingeckoId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today());
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const { suggestions, clear } = useAssetSearch(name, assetType, searching);
  const { submitting, error, run } = useSubmit(onClose, "Couldn't add the asset. Please try again.");

  const picked = !searching && name.trim() !== "";

  useEffect(() => {
    setCurrentPrice(null);
    if (!picked || assetType !== "stock") return;
    secureFetch(`/assets/price?asset=${encodeURIComponent(name.trim())}`, { skipDecrypt: true })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCurrentPrice(data?.price > 0 ? data.price : null))
      .catch(() => setCurrentPrice(null));
  }, [picked, name, assetType]);

  const canSubmit = name.trim() !== "" && parseNumber(quantity) > 0 && parseNumber(price) > 0 && date !== "" && !submitting;

  const submit = () =>
    run(() =>
      addTrade({
        assetName: name.trim(),
        date,
        quantityChange: parseNumber(quantity),
        pricePerUnit: parseNumber(price),
        type: "BUY",
        coingeckoId: assetType === "crypto" ? coingeckoId : null,
      }),
    );

  return (
    <Sheet title={assetType === "crypto" ? "New Crypto" : "New Stock"} onClose={onClose}>
      <View style={styles.autocomplete}>
        <Field
          label="Name"
          value={name}
          placeholder={assetType === "crypto" ? "e.g. BTC" : "e.g. AAPL"}
          autoCapitalize="characters"
          onChangeText={(v) => {
            setName(v);
            setSearching(true);
            setCoingeckoId(null);
          }}
          autoFocus
        />
        {suggestions.length > 0 ? (
          <View style={styles.suggestions}>
            {suggestions.map((s) => (
              <Pressable
                key={s.key}
                style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
                onPress={() => {
                  setName(s.symbol.toUpperCase());
                  setCoingeckoId(s.coingeckoId);
                  setSearching(false);
                  clear();
                }}
              >
                <Text style={styles.suggestionSymbol}>{s.symbol.toUpperCase()}</Text>
                <Text style={styles.suggestionName} numberOfLines={1}>{s.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      <NumberField label="Quantity" value={quantity} onChangeText={setQuantity} />
      <NumberField label="Price/unit (USD)" value={price} onChangeText={setPrice} />
      {currentPrice != null ? (
        <View style={styles.hintRow}>
          <Text style={styles.hint}>Current price: {formatCurrency(currentPrice, "USD", 2)}</Text>
          <TextLink title="Use" onPress={() => setPrice(String(+currentPrice.toFixed(2)))} />
        </View>
      ) : null}
      <DateField label="Date" value={date} onChange={setDate} />
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function TradeSheet({
  position,
  type,
  assetType,
  onClose,
}: {
  position: Position;
  type: "BUY" | "SELL";
  assetType: AssetType;
  onClose: () => void;
}) {
  const { addTrade, sellAllPosition, livePrice } = usePortfolio();
  const ticker = position.asset.ticker;
  const current = livePrice(position);
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState(current != null ? String(+current.toFixed(2)) : "");
  const [date, setDate] = useState(today());
  const { submitting, error, run } = useSubmit(onClose, "Couldn't save the transaction. Please try again.");

  const qty = parseNumber(quantity);
  const oversell = type === "SELL" && qty > position.quantity;
  const canSubmit = qty > 0 && parseNumber(price) > 0 && date !== "" && !oversell && !submitting;

  const submit = () =>
    run(() => addTrade({ assetName: ticker, date, quantityChange: qty, pricePerUnit: parseNumber(price), type }));

  const sellAll = async () => {
    const ok = await confirm(
      `Sell all ${ticker}?`,
      "The position is sold at the current price and the money goes to Digital cash.",
      "Sell all",
    );
    if (ok) run(() => sellAllPosition(position.assetId));
  };

  return (
    <Sheet title={`${type === "BUY" ? "Buy" : "Sell"} ${ticker}`} onClose={onClose}>
      <NumberField
        label="Quantity"
        value={quantity}
        onChangeText={setQuantity}
        placeholder=""
        hint={type === "SELL" ? `You hold ${formatQuantity(position.quantity, assetType)}` : undefined}
      />
      {oversell ? <Text style={styles.error}>That's more than you hold.</Text> : null}
      <NumberField label="Price (USD)" value={price} onChangeText={setPrice} />
      <DateField label="Date" value={date} onChange={setDate} />
      <FormActions
        submitTitle="Submit"
        onSubmit={submit}
        canSubmit={canSubmit}
        submitting={submitting}
        error={error}
        extra={type === "SELL" ? <Button title="Sell all" variant="danger" onPress={sellAll} disabled={submitting} /> : null}
      />
    </Sheet>
  );
}

export function PositionDetailsSheet({
  position,
  assetType,
  onClose,
}: {
  position: Position;
  assetType: AssetType;
  onClose: () => void;
}) {
  const { money, livePrice, deletePosition } = usePortfolio();
  const ticker = position.asset.ticker;
  const current = livePrice(position);
  const transactions = position.transactions
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const remove = async () => {
    const ok = await confirm(
      `Delete ${ticker}?`,
      "The position and all its transactions will be removed from this portfolio.",
      "Delete",
    );
    if (!ok) return;
    try {
      await deletePosition(position.assetId);
      onClose();
    } catch {
      showError("Couldn't delete. Please try again.");
    }
  };

  return (
    <Sheet title={`${ticker} Details`} onClose={onClose}>
      <DetailRow label="Total q-ty" value={formatQuantity(position.quantity, assetType)} />
      <DetailRow label="Current price" value={current != null ? money(current, "USD", 2) : "—"} />
      <DetailRow label="Average price" value={position.price != null ? money(position.price, "USD", 2) : "—"} />
      <HistoryTable
        columns={["Trade type", "Date", "Quantity", "Price"]}
        rows={transactions.map((t) => ({
          key: t.id,
          cells: [
            { text: t.type, color: t.type === "BUY" ? colors.success : colors.danger },
            { text: shortDate(t.date) },
            { text: formatQuantity(t.quantityChange, assetType) },
            { text: money(t.pricePerUnit, "USD", 2) },
          ],
        }))}
      />
      <Button title={`Delete ${ticker}`} variant="danger" onPress={remove} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  autocomplete: { gap: space.xs },
  suggestions: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    backgroundColor: colors.screen,
    overflow: "hidden",
  },
  suggestion: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: { backgroundColor: colors.elevated },
  suggestionSymbol: { color: colors.text, fontSize: font.body, fontWeight: weight.bold },
  suggestionName: { flex: 1, color: colors.textSecondary, fontSize: font.body },
  hintRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: -space.sm },
  hint: { color: colors.textTertiary, fontSize: font.label },
  error: { color: colors.danger, fontSize: font.label, marginTop: -space.sm },
});
