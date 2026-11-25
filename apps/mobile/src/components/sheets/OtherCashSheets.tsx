import { useState } from "react";
import { Button, Field } from "../ui";
import { confirm, DateField, FormActions, NumberField, OptionPicker, Sheet, useSubmit } from "../forms";
import { usePortfolio } from "../../context/PortfolioContext";
import { parseNumber, today } from "../../lib/format";
import { Cash, CURRENCIES, MixedAsset } from "../../lib/types";

export function NewOtherSheet({ onClose }: { onClose: () => void }) {
  const { createOther } = usePortfolio();
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today());
  const [currentValue, setCurrentValue] = useState("");
  const { submitting, error, run } = useSubmit(onClose, "Couldn't add the asset. Please try again.");

  const canSubmit = name.trim() !== "" && parseNumber(quantity) > 0 && parseNumber(price) > 0 && date !== "" && !submitting;

  const submit = () =>
    run(() =>
      createOther({
        name: name.trim(),
        quantity: parseNumber(quantity),
        purchasePrice: parseNumber(price),
        purchaseDate: date,
        currentValue: currentValue !== "" ? parseNumber(currentValue) : null,
      }),
    );

  return (
    <Sheet title="New Other" onClose={onClose}>
      <Field label="Name" value={name} onChangeText={setName} autoCapitalize="sentences" autoFocus />
      <NumberField label="Quantity" value={quantity} onChangeText={setQuantity} />
      <NumberField label="Buying price (USD)" value={price} onChangeText={setPrice} />
      <DateField label="Buying date" value={date} onChange={setDate} />
      <NumberField label="Current value (USD, optional)" value={currentValue} onChangeText={setCurrentValue} />
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function UpdateValueSheet({ asset, onClose }: { asset: MixedAsset; onClose: () => void }) {
  const { updateOtherValue, deleteOther } = usePortfolio();
  const [value, setValue] = useState(asset.currentValue != null ? String(asset.currentValue) : "");
  const { submitting, error, run } = useSubmit(onClose);

  const canSubmit = value !== "" && parseNumber(value) >= 0 && !submitting;

  const remove = async () => {
    const ok = await confirm(`Delete ${asset.name}?`, "The asset will be removed from this portfolio.", "Delete");
    if (ok) run(() => deleteOther(asset.id));
  };

  return (
    <Sheet title={`Update ${asset.name}`} onClose={onClose}>
      <NumberField label="Current value per unit (USD)" value={value} onChangeText={setValue} />
      <FormActions
        onSubmit={() => run(() => updateOtherValue(asset.id, parseNumber(value)))}
        canSubmit={canSubmit}
        submitting={submitting}
        error={error}
        extra={<Button title={`Delete ${asset.name}`} variant="danger" onPress={remove} disabled={submitting} />}
      />
    </Sheet>
  );
}

export function CashSheet({ entry, onClose }: { entry?: Cash; onClose: () => void }) {
  const { createCash, updateCash, deleteCash } = usePortfolio();
  const [name, setName] = useState(entry?.name ?? "");
  const [currency, setCurrency] = useState(entry?.currency ?? "USD");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const { submitting, error, run } = useSubmit(onClose);

  const canSubmit = amount !== "" && parseNumber(amount) >= 0 && !submitting;

  const submit = () => {
    const input = { name: name.trim() || null, currency, amount: parseNumber(amount) };
    run(() => (entry ? updateCash(entry.id, input) : createCash(input)));
  };

  const remove = async () => {
    if (!entry) return;
    const ok = await confirm(
      `Delete ${entry.name ?? `${entry.currency} cash`}?`,
      "This cash entry will be removed from the portfolio.",
      "Delete",
    );
    if (ok) run(() => deleteCash(entry.id));
  };

  return (
    <Sheet title={entry ? "Edit Cash" : "New Cash"} onClose={onClose}>
      <Field label="Name (optional)" value={name} onChangeText={setName} placeholder="e.g. Savings account" autoCapitalize="sentences" />
      <OptionPicker label="Currency" options={CURRENCIES.map((c) => ({ value: c, label: c }))} value={currency} onChange={setCurrency} />
      <NumberField label="Amount" value={amount} onChangeText={setAmount} placeholder="e.g. 1000" />
      <FormActions
        onSubmit={submit}
        canSubmit={canSubmit}
        submitting={submitting}
        error={error}
        extra={entry ? <Button title="Delete" variant="danger" onPress={remove} disabled={submitting} /> : null}
      />
    </Sheet>
  );
}
