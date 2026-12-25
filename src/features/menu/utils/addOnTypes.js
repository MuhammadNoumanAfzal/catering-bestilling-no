export const independentAddOnsEnabled = import.meta.env?.VITE_INDEPENDENT_ADDONS_ENABLED !== "false";
export const standaloneProductFields = independentAddOnsEnabled ? "addOnType minimumQuantity" : "";
export const orderableProductFilter = independentAddOnsEnabled ? "orderableOnly: true" : 'productType: "menu"';

export function isIndependentAddOn(item) {
  return String(item?.addOnType || "").toUpperCase() === "INDEPENDENT";
}

export function isAddOnProduct(item) {
  return ["add-on", "addon", "add_on"].includes(String(item?.productType || "").toLowerCase());
}

export function isDirectlyOrderableProduct(item, enabled = independentAddOnsEnabled) {
  return !isAddOnProduct(item) || (enabled && isIndependentAddOn(item));
}

export function getLineGuestCount(item, fallback) {
  const ownCount = Number(item?.personCount);
  if (Number.isFinite(ownCount) && ownCount > 0) {
    return Math.max(1, Math.trunc(ownCount));
  }
  const minCount = Number(item?.minimumGuests ?? item?.serves);
  if (!item?.isAddOn && item?.pricingType !== "fixed" && Number.isFinite(minCount) && minCount > 0) {
    return Math.max(1, Math.trunc(minCount));
  }
  return Math.max(1, Number(fallback) || 1);
}
