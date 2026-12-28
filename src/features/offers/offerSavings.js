export function offerSavings(summary) {
  if (!summary?.offer) return null;
  const offer = summary.offer;
  // Multi-menu / total-based offer savings
  if (offer.normalTotal != null && offer.agreedTotal != null) {
    const original = Number(offer.normalTotal);
    const agreed = Number(offer.agreedTotal);
    const savings = Math.max(0, Number(offer.discountAmount ?? (original - agreed)));
    if (Number.isFinite(original) && Number.isFinite(agreed) && original > 0 && agreed > 0 && savings > 0) {
      return { original, agreed, savings };
    }
  }
  if (Number(summary.personCount) !== Number(offer.personCount)) return null;
  const main = summary.items?.filter(item => !item.isAddOn) || [];
  if (main.length !== 1) return null;
  const item = main[0], original = Number(item.catalogueUnitPrice), agreed = Number(item.unitPrice), guests = Number(summary.personCount);
  if (item.pricingType !== 'per-person' || Number(item.quantity) !== 1 || !Number.isFinite(original) || !Number.isFinite(agreed) || !Number.isFinite(guests) || guests <= 0 || agreed <= 0 || original < agreed || agreed !== Number(offer.pricePerPerson)) return null;
  return { original: original * guests, agreed: agreed * guests, savings: (original - agreed) * guests };
}
