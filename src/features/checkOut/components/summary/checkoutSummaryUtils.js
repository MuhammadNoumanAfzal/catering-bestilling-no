import { formatMoney } from "../../../pricing/formatMoney.js";
import { getLineGuestCount } from "../../../menu/utils/addOnTypes.js";
export const TIP_OPTIONS = [
  { label: "10%", value: 0.1 },
  { label: "15%", value: 0.15 },
  { label: "20%", value: 0.2 },
  { label: "Annet", value: "other" },
];

export const SALES_TAX_RATE = 0.15;

export const formatCurrency = formatMoney;

export function extractAmount(value) {
  return parseBackendAmount(value);
}

function firstPositiveAmount(...values) {
  for (const value of values) {
    const amount = parseBackendAmount(value);

    if (amount > 0) {
      return amount;
    }
  }

  return 0;
}

export function parseBackendAmount(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const rawValue = `${value ?? ""}`.trim().replace(/,-$/, "");

  if (!rawValue) {
    return 0;
  }

  const numericValue = rawValue
    .replace(/[^\d,.-]/g, "")
    .replace(/\s+/g, "");
  const hasComma = numericValue.includes(",");
  const hasDot = numericValue.includes(".");
  const lastCommaIndex = numericValue.lastIndexOf(",");
  const lastDotIndex = numericValue.lastIndexOf(".");
  const commaDecimalDigits = hasComma ? numericValue.length - lastCommaIndex - 1 : 0;
  const dotDecimalDigits = hasDot ? numericValue.length - lastDotIndex - 1 : 0;
  const decimalSeparator =
    hasComma && hasDot
      ? lastCommaIndex > lastDotIndex
        ? ","
        : "."
      : hasComma && commaDecimalDigits !== 3
        ? ","
        : hasDot && dotDecimalDigits !== 3
          ? "."
          : "";
  const normalized = decimalSeparator
    ? numericValue
        .replace(new RegExp(`[^\\d${decimalSeparator}-]`, "g"), "")
        .replace(decimalSeparator, ".")
    : numericValue.replace(/[^\d-]/g, "");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getTipValue(summary, subtotal) {
  if (summary.tipRate === "other") {
    return Number(summary.customTipAmount ?? 0);
  }
  return typeof summary.tipRate === "number" ? subtotal * summary.tipRate : 0;
}

export function getLocalMerchandiseTotal(orderSummary) {
  const items = Array.isArray(orderSummary?.items) ? orderSummary.items : [];
  const personCount = orderSummary?.personCount;

  return items.reduce(
    (sum, item) => sum + getItemPrice(item, personCount),
    0,
  );
}

export function getItemServes(item, personCount) {
  if (item.addOnType === "INDEPENDENT" || (item.pricingType !== "fixed" && Number(item.personCount) > 0)) return getLineGuestCount(item, personCount);
  const baseServes = Number(item.totalServes ?? item.serves ?? 0);
  const normalizedPersonCount = Math.max(1, Number(personCount ?? 0) || 1);

  if (baseServes > 0) {
    return baseServes;
  }

  return normalizedPersonCount;
}

export function getItemPrice(item, personCount) {
  const pricingType = item.pricingType === "fixed" ? "fixed" : "per-person";
  const storedPrice = Number(item.price ?? 0);
  const unitPrice = Number(item.unitPrice ?? 0);
  const quantity = item.addOnType === "INDEPENDENT" && pricingType === "per-person" ? 1 : Math.max(1, Number(item.quantity ?? 1));
  const normalizedPersonCount = getLineGuestCount(item, personCount);

  if (pricingType === "fixed") {
    if (storedPrice > 0) {
      return storedPrice;
    }

    if (unitPrice > 0) {
      return unitPrice * quantity;
    }

    return Number(item.price ?? 0);
  }

  if (unitPrice > 0) {
    return unitPrice * quantity * normalizedPersonCount;
  }

  return storedPrice;
}

export function getPreviewItemPrice(item, summary) {
  const previewItems = summary.previewItems || [];
  if (!summary.pricing || !previewItems.length) return getItemPrice(item, summary.personCount);
  const productId = item.isAddOn ? item.parentMenuItemId : item.productId;
  const preview = previewItems.find((entry) => String(entry.productId) === String(productId));
  if (!preview) return getItemPrice(item, summary.personCount);
  if (item.isAddOn) {
    const addon = (preview.selectedAddons || []).find((entry) => entry.name === item.name);
    return addon ? parseBackendAmount(addon.totalPrice) : getItemPrice(item, summary.personCount);
  }
  const addonTotal = (preview.selectedAddons || []).reduce((sum, addon) => sum + parseBackendAmount(addon.totalPrice), 0);
  return parseBackendAmount(preview.lineTotal) - addonTotal;
}

export function sortSummaryItems(items) {
  return [...items].sort((left, right) => {
    if (left.isAddOn === right.isAddOn) {
      return 0;
    }

    return left.isAddOn ? 1 : -1;
  });
}

export function getVendorTotals(cart) {
  const backendPricing = cart?.orderSummary?.pricing;

  if (backendPricing) {
    const pricesIncludeVat = backendPricing.pricesIncludeVat !== false;
    const backendSubtotal = parseBackendAmount(backendPricing.subtotal);
    const backendAddOnsTotal = parseBackendAmount(backendPricing.addOnsTotal);
    const backendTaxAmount = parseBackendAmount(backendPricing.taxAmount);
    const localMainItemsGrossTotal = cart.orderSummary.items
      .filter((item) => !item?.isAddOn)
      .reduce((sum, item) => sum + getItemPrice(item, cart.orderSummary.personCount), 0);
    const localAddOnsGrossTotal = cart.orderSummary.items
      .filter((item) => item?.isAddOn)
      .reduce((sum, item) => sum + getItemPrice(item, cart.orderSummary.personCount), 0);
    const addOnsTotal = backendAddOnsTotal;
    const deliveryFee = parseBackendAmount(backendPricing.deliveryFee);
    const tipValue = parseBackendAmount(backendPricing.tipAmount);
    const discountAmount = parseBackendAmount(backendPricing.discountAmount);
    const serviceFee = parseBackendAmount(backendPricing.serviceFee);
    const salesTax = backendTaxAmount;
    const grandTotal = parseBackendAmount(backendPricing.grandTotal);
    const subtotal = backendSubtotal;
    const catalogueTotal = localMainItemsGrossTotal + localAddOnsGrossTotal + deliveryFee + tipValue + serviceFee - discountAmount;

    return {
      subtotal,
      deliveryFee,
      salesTax,
      pricesIncludeVat,
      addOnsTotal,
      tipValue,
      discountAmount,
      serviceFee,
      minimumOrderShortfall: parseBackendAmount(backendPricing.minimumOrderShortfall),
      grandTotal,
      pricingMismatch: cart.orderSummary.offer ? !(backendPricing.offerValidated?.requestId === cart.orderSummary.offer.requestId && backendPricing.offerValidated?.quoteRevision === cart.orderSummary.offer.quoteRevision) : pricesIncludeVat && Math.abs(catalogueTotal - grandTotal) > 0.02,
    };
  }

  const mainItemsGrossTotal = cart.orderSummary.items
    .filter((item) => !item?.isAddOn)
    .reduce((sum, item) => sum + getItemPrice(item, cart.orderSummary.personCount), 0);
  const addOnsGrossTotal = cart.orderSummary.items
    .filter((item) => item?.isAddOn)
    .reduce((sum, item) => sum + getItemPrice(item, cart.orderSummary.personCount), 0);
  const offerDiscount = Math.max(
    0,
    Number(cart?.orderSummary?.offer?.discountAmount || 0),
  );
  const discountedMainGross = Math.max(0, mainItemsGrossTotal - offerDiscount);
  const qualifyingAmount = discountedMainGross + addOnsGrossTotal;
  const freeDeliveryOver = firstPositiveAmount(
    cart.vendor.freeDeliveryOverAmount,
    cart.vendor.deliverySettings?.freeDeliveryOver,
    cart.vendor.freeDeliveryOver,
  );
  // This is only an estimate; submitted orders still use backend pricing.
  const deliveryFee = freeDeliveryOver > 0 && qualifyingAmount >= freeDeliveryOver
    ? 0
    : firstPositiveAmount(
        cart.vendor.deliveryFeeAmount,
        cart.vendor.deliverySettings?.baseDeliveryFee,
        cart.vendor.deliveryFee,
      );
  const subtotalExVat = discountedMainGross / (1 + SALES_TAX_RATE);
  const addOnsExVat = addOnsGrossTotal / (1 + SALES_TAX_RATE);
  const salesTax = qualifyingAmount - subtotalExVat - addOnsExVat;
  const tipValue = getTipValue(cart.orderSummary, qualifyingAmount);
  const grandTotal = qualifyingAmount + deliveryFee + tipValue;

  return {
    subtotal: mainItemsGrossTotal,
    deliveryFee,
    salesTax,
    pricesIncludeVat: true,
    addOnsTotal: addOnsGrossTotal,
    tipValue,
    discountAmount: offerDiscount,
    serviceFee: 0,
    grandTotal,
  };
}

export function getCheckoutTotals(carts) {
  return carts.reduce(
    (accumulator, cart) => {
      const totals = getVendorTotals(cart);

      return {
        subtotal: accumulator.subtotal + totals.subtotal,
        deliveryFee: accumulator.deliveryFee + totals.deliveryFee,
        salesTax: accumulator.salesTax + totals.salesTax,
        addOnsTotal: accumulator.addOnsTotal + totals.addOnsTotal,
        tip: accumulator.tip + totals.tipValue,
        discountAmount: accumulator.discountAmount + totals.discountAmount,
        serviceFee: accumulator.serviceFee + totals.serviceFee,
        grandTotal: accumulator.grandTotal + totals.grandTotal,
      };
    },
    {
      subtotal: 0,
      deliveryFee: 0,
      salesTax: 0,
      addOnsTotal: 0,
      tip: 0,
      discountAmount: offerDiscount,
      serviceFee: 0,
      grandTotal: 0,
    },
  );
}
