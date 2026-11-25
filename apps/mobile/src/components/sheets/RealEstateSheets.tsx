import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Button, Field } from "../ui";
import { confirm, DateField, FormActions, IconButton, NumberField, OptionPicker, Sheet, showError, useSubmit } from "../forms";
import { DetailRow, gainColor, HistoryTable } from "../AssetCard";
import { usePortfolio } from "../../context/PortfolioContext";
import { fromDay, parseNumber, shortDate, today } from "../../lib/format";
import { realEstateStats } from "../../lib/metrics";
import { Lease, REAL_ESTATE_LABEL, REAL_ESTATE_TYPES, RealEstate } from "../../lib/types";
import { colors, font, space } from "../../theme";

const TYPES = REAL_ESTATE_TYPES.map((t) => ({ value: t as string, label: REAL_ESTATE_LABEL[t] }));
const day = (iso: string) => iso.slice(0, 10);

export function NewPropertySheet({ onClose }: { onClose: () => void }) {
  const { createProperty } = usePortfolio();
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today());
  const [area, setArea] = useState("");
  const [rooms, setRooms] = useState("");
  const { submitting, error, run } = useSubmit(onClose, "Couldn't add the property. Please try again.");

  const canSubmit = name.trim() !== "" && type !== "" && parseNumber(price) > 0 && date !== "" && !submitting;

  const submit = () =>
    run(() =>
      createProperty({
        name: name.trim(),
        type,
        purchasePrice: parseNumber(price),
        purchaseDate: date,
        totalArea: area !== "" ? parseNumber(area) : null,
        rooms: rooms !== "" ? parseInt(rooms, 10) : null,
      }),
    );

  return (
    <Sheet title="New Real Estate" onClose={onClose}>
      <Field label="Name" value={name} onChangeText={setName} autoCapitalize="sentences" autoFocus />
      <OptionPicker label="Type" options={TYPES} value={type} onChange={setType} />
      <NumberField label="Buying price (USD)" value={price} onChangeText={setPrice} />
      <DateField label="Buying date" value={date} onChange={setDate} />
      <NumberField label="Total area, m²" value={area} onChangeText={setArea} />
      <NumberField label="Rooms" value={rooms} onChangeText={setRooms} integer />
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function EditPricesSheet({ property, onClose }: { property: RealEstate; onClose: () => void }) {
  const { updatePropertyPrices } = usePortfolio();
  const [purchasePrice, setPurchasePrice] = useState(String(property.purchasePrice));
  const [currentValue, setCurrentValue] = useState(property.currentValue != null ? String(property.currentValue) : "");
  const { submitting, error, run } = useSubmit(onClose);

  const canSubmit =
    parseNumber(purchasePrice) > 0 && (currentValue === "" || parseNumber(currentValue) >= 0) && !submitting;

  const submit = () =>
    run(() =>
      updatePropertyPrices(property.id, {
        purchasePrice: parseNumber(purchasePrice),
        currentValue: currentValue === "" ? null : parseNumber(currentValue),
      }),
    );

  return (
    <Sheet title={`Edit ${property.name}`} onClose={onClose}>
      <NumberField label="Buying price (USD)" value={purchasePrice} onChangeText={setPurchasePrice} />
      <NumberField label="Current price (USD)" value={currentValue} onChangeText={setCurrentValue} placeholder="Market value today" />
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function LendSheet({ property, lease, onClose }: { property: RealEstate; lease?: Lease; onClose: () => void }) {
  const { lend, updateLease } = usePortfolio();
  const [monthlyRent, setMonthlyRent] = useState(lease ? String(lease.monthlyRent) : "");
  const [startDate, setStartDate] = useState(lease ? day(lease.startDate) : today());
  const [endDate, setEndDate] = useState(lease ? day(lease.endDate) : "");
  const { submitting, error, run } = useSubmit(onClose);

  const badRange = startDate !== "" && endDate !== "" && endDate <= startDate;
  const canSubmit = parseNumber(monthlyRent) > 0 && startDate !== "" && endDate !== "" && !badRange && !submitting;

  const submit = () => {
    const input = { monthlyRent: parseNumber(monthlyRent), startDate, endDate };
    run(() => (lease ? updateLease(lease.id, input) : lend(property.id, input)));
  };

  return (
    <Sheet title={`${lease ? "Edit lending" : "Lend"} ${property.name}`} onClose={onClose}>
      <NumberField label="Monthly price (USD)" value={monthlyRent} onChangeText={setMonthlyRent} />
      <DateField label="Start date" value={startDate} onChange={setStartDate} />
      <DateField
        label="End date"
        value={endDate}
        onChange={setEndDate}
        minimumDate={startDate ? fromDay(startDate) : undefined}
      />
      {badRange ? <Text style={styles.error}>End date must be after start date</Text> : null}
      <FormActions submitTitle="Submit" onSubmit={submit} canSubmit={canSubmit} submitting={submitting} error={error} />
    </Sheet>
  );
}

export function PropertyDetailsSheet({
  property,
  onClose,
  onEditLease,
}: {
  property: RealEstate;
  onClose: () => void;
  onEditLease: (lease: Lease) => void;
}) {
  const { money, signedMoney, deleteProperty } = usePortfolio();
  const { occupancyPct, totalReturn } = realEstateStats(property);
  const leases = property.transactions
    .slice()
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  const pct = property.purchasePrice > 0 ? (totalReturn / property.purchasePrice) * 100 : null;

  const remove = async () => {
    const ok = await confirm(`Delete ${property.name}?`, "The property and its lending history will be removed.", "Delete");
    if (!ok) return;
    try {
      await deleteProperty(property.id);
      onClose();
    } catch {
      showError("Couldn't delete. Please try again.");
    }
  };

  return (
    <Sheet title={`${property.name} Details`} onClose={onClose}>
      <DetailRow label="Type" value={REAL_ESTATE_LABEL[property.type] ?? property.type} />
      <DetailRow label="Rooms" value={property.rooms != null ? String(property.rooms) : "—"} />
      <DetailRow label="Total area, m²" value={property.totalArea != null ? String(property.totalArea) : "—"} />
      <DetailRow label="Buying price" value={money(property.purchasePrice)} />
      <DetailRow label="Current price" value={property.currentValue != null ? money(property.currentValue) : "—"} />
      <DetailRow label="Occupancy, %" value={occupancyPct.toFixed(1)} />
      <DetailRow
        label="Total return"
        value={`${signedMoney(totalReturn)}${pct != null ? ` (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%)` : ""}`}
        color={gainColor(totalReturn)}
      />
      <HistoryTable
        columns={["Type", "Date", "Price", "Mon income"]}
        rows={[
          {
            key: "buy",
            cells: [
              { text: "BUY", color: colors.success },
              { text: shortDate(property.purchaseDate) },
              { text: money(property.purchasePrice) },
              { text: "-" },
            ],
          },
          ...leases.map((t) => ({
            key: t.id,
            cells: [
              { text: "LEND", color: colors.orange },
              { text: shortDate(t.startDate) },
              { text: `until ${shortDate(t.endDate)}` },
              { text: money(t.monthlyRent) },
            ],
            right: <IconButton icon="create-outline" label="Edit lending" size={18} onPress={() => onEditLease(t)} />,
          })),
        ]}
      />
      <Button title={`Delete ${property.name}`} variant="danger" onPress={remove} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: font.label, marginTop: -space.sm },
});
