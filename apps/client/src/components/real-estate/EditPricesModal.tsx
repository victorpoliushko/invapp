import { useState } from "react";
import { Modal } from "../Modal";
import { RealEstate } from "./types";
import { useRealEstateActions } from "./useRealEstate";

export function EditPricesModal({ property, onClose }: { property: RealEstate; onClose: () => void }) {
  const { updatePrices } = useRealEstateActions();
  const [purchasePrice, setPurchasePrice] = useState(String(property.purchasePrice));
  const [currentValue, setCurrentValue] = useState(property.currentValue != null ? String(property.currentValue) : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = parseFloat(purchasePrice) > 0 && (currentValue === "" || parseFloat(currentValue) >= 0) && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await updatePrices(property.id, {
        purchasePrice: parseFloat(purchasePrice),
        currentValue: currentValue === "" ? null : parseFloat(currentValue),
      });
      onClose();
    } catch {
      setError("Couldn't save. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <Modal labelledBy="edit-prices-title" onClose={onClose}>
      <form className="modal-body" onSubmit={handleSubmit}>
        <h2 id="edit-prices-title" className="modal-title">Edit {property.name}</h2>

        <div className="modal-fields">
          <label className="field">
            <span className="field-label">Buying price (USD)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              autoFocus
            />
          </label>
          <label className="field">
            <span className="field-label">Current price (USD)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Market value today"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
            />
          </label>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {submitting ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
