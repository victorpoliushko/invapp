import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button, TextLink } from "./ui";
import { confirm, DateField, FormActions, IconButton, NumberField, useSubmit } from "./forms";
import { HistoryTable } from "./AssetCard";
import { TradeEdit } from "../context/PortfolioContext";
import { parseNumber, shortDate, toDay } from "../lib/format";
import { TradeType } from "../lib/types";
import { colors, font, radius, space, weight } from "../theme";

export type TradeRow = { id: string; type: TradeType; date: string; quantity: number; pricePerUnit: number };

// Trade list for a details sheet. The pencil on a row opens an inline editor
// below the table (a second sheet can't be stacked on top of this one on iOS).
export function TradeHistory({
  trades,
  quantityText,
  priceText,
  priceLabel,
  onSave,
  onDelete,
}: {
  trades: TradeRow[];
  quantityText: (quantity: number) => string;
  priceText: (price: number) => string;
  priceLabel: string;
  onSave: (id: string, edit: TradeEdit) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const sorted = trades.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const editing = sorted.find((t) => t.id === editingId);

  return (
    <>
      <HistoryTable
        columns={["Trade type", "Date", "Quantity", "Price"]}
        rows={sorted.map((t) => ({
          key: t.id,
          cells: [
            { text: t.type, color: t.type === "BUY" ? colors.success : colors.danger },
            { text: shortDate(t.date) },
            { text: quantityText(t.quantity) },
            { text: priceText(t.pricePerUnit) },
          ],
          right: (
            <IconButton
              icon={t.id === editingId ? "create" : "create-outline"}
              label={`Edit ${t.type.toLowerCase()} on ${shortDate(t.date)}`}
              size={18}
              color={t.id === editingId ? colors.primary : colors.textSecondary}
              onPress={() => setEditingId(t.id === editingId ? null : t.id)}
            />
          ),
        }))}
      />
      {editing ? (
        <TradeEditor
          key={editing.id}
          trade={editing}
          priceLabel={priceLabel}
          onSave={(edit) => onSave(editing.id, edit)}
          onDelete={() => onDelete(editing.id)}
          onDone={() => setEditingId(null)}
        />
      ) : null}
    </>
  );
}

function TradeEditor({
  trade,
  priceLabel,
  onSave,
  onDelete,
  onDone,
}: {
  trade: TradeRow;
  priceLabel: string;
  onSave: (edit: TradeEdit) => Promise<void>;
  onDelete: () => Promise<void>;
  onDone: () => void;
}) {
  const [quantity, setQuantity] = useState(String(trade.quantity));
  const [price, setPrice] = useState(String(trade.pricePerUnit));
  const [date, setDate] = useState(toDay(new Date(trade.date)));
  const { submitting, error, run } = useSubmit(onDone, "Couldn't save the trade. Please try again.");

  const canSubmit = parseNumber(quantity) > 0 && parseNumber(price) > 0 && date !== "" && !submitting;

  const remove = async () => {
    const ok = await confirm(
      `Delete this ${trade.type.toLowerCase()}?`,
      `The ${shortDate(trade.date)} trade is removed and the position is recalculated.`,
      "Delete",
    );
    if (ok) run(onDelete);
  };

  return (
    <View style={styles.editor}>
      <View style={styles.editorHeader}>
        <Text style={styles.editorTitle}>
          Edit {trade.type === "BUY" ? "buy" : "sell"} · {shortDate(trade.date)}
        </Text>
        <TextLink title="Cancel" onPress={onDone} />
      </View>
      <NumberField label="Quantity" value={quantity} onChangeText={setQuantity} placeholder="" />
      <NumberField label={priceLabel} value={price} onChangeText={setPrice} placeholder="" />
      <DateField label="Date" value={date} onChange={setDate} />
      <FormActions
        onSubmit={() => run(() => onSave({ date, quantity: parseNumber(quantity), pricePerUnit: parseNumber(price) }))}
        canSubmit={canSubmit}
        submitting={submitting}
        error={error}
        extra={<Button title="Delete trade" variant="danger" onPress={remove} disabled={submitting} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  editor: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.screen,
  },
  editorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  editorTitle: { color: colors.text, fontSize: font.body, fontWeight: weight.semiBold },
});
