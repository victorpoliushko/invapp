import { useState } from "react";
import { Text, StyleSheet } from "react-native";
import { Button, Field } from "../ui";
import { confirm, DateField, FormActions, NumberField, OptionPicker, Sheet, showError, useSubmit } from "../forms";
import { DetailRow, HistoryTable } from "../AssetCard";
import { usePortfolio } from "../../context/PortfolioContext";
import { parseNumber, shortDate, today } from "../../lib/format";
import { Bond, BOND_CURRENCIES, CouponFrequency, FREQUENCY_LABEL } from "../../lib/types";
import { colors, font, space } from "../../theme";

const FREQUENCIES = (Object.keys(FREQUENCY_LABEL) as CouponFrequency[]).map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }));

export function NewBondSheet({ onClose }: { onClose: () => void }) {
  const { createBond } = usePortfolio();
  const [isin, setIsin] = useState("");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [faceValue, setFaceValue] = useState("");
  const [maturityDate, setMaturityDate] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [quantity, setQuantity] = useState("");
  const [couponRate, setCouponRate] = useState("");
  const [frequency, setFrequency] = useState<CouponFrequency | "">("");
  const { submitting, error, run } = useSubmit(onClose, "Couldn't add the bond. Please try again.");

  const canSubmit =
    isin.trim() !== "" &&
    name.trim() !== "" &&
    parseNumber(purchasePrice) > 0 &&
    parseNumber(faceValue) > 0 &&
    maturityDate !== "" &&
    purchaseDate !== "" &&
    parseNumber(quantity) > 0 &&
    couponRate !== "" &&
    !Number.isNaN(parseNumber(couponRate)) &&
    frequency !== "" &&
    !submitting;

  const submit = () => {
    if (frequency === "") return;
    run(() =>
      createBond({
        isin: isin.trim(),
        name: name.trim(),
        purchasePrice: parseNumber(purchasePrice),
        faceValue: parseNumber(faceValue),
        couponRate: parseNumber(couponRate),
        couponFrequency: frequency,
        currency,
        quantity: parseNumber(quantity),
        purchaseDate,
        maturityDate,
      }),
    );
  };

  return (
    <Sheet title="New Bond" onClose={onClose}>
      <Field label="ISIN" value={isin} onChangeText={setIsin} autoCapitalize="characters" autoFocus />
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. US Treasury 2027" autoCapitalize="sentences" />
      <OptionPicker label="Currency" options={BOND_CURRENCIES.map((c) => ({ value: c, label: c }))} value={currency} onChange={setCurrency} />
      <NumberField label="Purchase price" value={purchasePrice} onChangeText={setPurchasePrice} />
      <NumberField label="Face value" value={faceValue} onChangeText={setFaceValue} />
      <DateField label="Maturity date" value={maturityDate} onChange={setMaturityDate} />
      <DateField label="Buying date" value={purchaseDate} onChange={setPurchaseDate} />
      <NumberField label="Quantity" value={quantity} onChangeText={setQuantity} />
      <NumberField label="Coupon %" value={couponRate} onChangeText={setCouponRate} />
      <OptionPicker label="Frequency" options={FREQUENCIES} value={frequency} onChange={setFrequency} />
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function BondTradeSheet({ bond, type, onClose }: { bond: Bond; type: "BUY" | "SELL"; onClose: () => void }) {
  const { addBondTrade, sellAllBond } = usePortfolio();
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today());
  const { submitting, error, run } = useSubmit(onClose, "Couldn't save the trade. Please try again.");

  const qty = parseNumber(quantity);
  const oversell = type === "SELL" && qty > bond.quantity;
  const canSubmit = qty > 0 && parseNumber(price) > 0 && date !== "" && !oversell && !submitting;

  const submit = () => run(() => addBondTrade(bond.id, { type, quantity: qty, pricePerUnit: parseNumber(price), date }));

  const sellAll = async () => {
    const ok = await confirm(`Sell all ${bond.isin}?`, "The bond is sold at its current value and the money goes to Cash.", "Sell all");
    if (ok) run(() => sellAllBond(bond.id));
  };

  return (
    <Sheet title={`${type === "BUY" ? "Buy" : "Sell"} ${bond.isin}`} onClose={onClose}>
      <NumberField
        label="Quantity"
        value={quantity}
        onChangeText={setQuantity}
        placeholder=""
        hint={type === "SELL" ? `You hold ${bond.quantity}` : undefined}
      />
      {oversell ? <Text style={styles.error}>That's more than you hold.</Text> : null}
      <NumberField label={`Price (${bond.currency})`} value={price} onChangeText={setPrice} />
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

export function BondDetailsSheet({ bond, onClose }: { bond: Bond; onClose: () => void }) {
  const { money, deleteBond } = usePortfolio();

  const remove = async () => {
    const ok = await confirm(`Delete ${bond.isin}?`, "The bond and all its trades will be removed from this portfolio.", "Delete");
    if (!ok) return;
    try {
      await deleteBond(bond.id);
      onClose();
    } catch {
      showError("Couldn't delete. Please try again.");
    }
  };

  return (
    <Sheet title={`${bond.isin} Details`} onClose={onClose}>
      <DetailRow label="Name" value={bond.name} />
      <DetailRow label="Total q-ty" value={String(bond.quantity)} />
      <DetailRow label="Face value" value={money(bond.faceValue, bond.currency, 2)} />
      <DetailRow label="Purchase price" value={money(bond.purchasePrice, bond.currency, 2)} />
      <HistoryTable
        columns={["Trade type", "Date", "Quantity", "Price"]}
        rows={(bond.transactions ?? []).map((t) => ({
          key: t.id,
          cells: [
            { text: t.type, color: t.type === "BUY" ? colors.success : colors.danger },
            { text: shortDate(t.date) },
            { text: String(t.quantity) },
            { text: money(t.pricePerUnit, bond.currency, 2) },
          ],
        }))}
      />
      <Button title={`Delete ${bond.isin}`} variant="danger" onPress={remove} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: font.label, marginTop: -space.sm },
});
