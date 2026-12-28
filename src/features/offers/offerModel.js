import { quoteTiming } from './offerTiming.js';
export const OPEN_STATUSES = new Set(['WAITING_FOR_VENDOR', 'OFFERED', 'ACCEPTED']);
export function moneyToOre(value) {
  const text = String(value ?? '').trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}
export function validQuote(value, normalPrice) {
  const amount = moneyToOre(value), normal = moneyToOre(normalPrice);
  return amount !== null && normal !== null && amount > 0 && amount < normal;
}
export function quoteInputError(value, normalPrice) {
  if (!/^\d*(?:[.,]\d{0,2})?$/.test(value) || /^[.,]/.test(value)) return 'format';
  if (!value) return '';
  const normalized = value.replace(',', '.').replace(/\.$/, '');
  const amount = moneyToOre(normalized), normal = moneyToOre(normalPrice);
  return amount !== null && normal !== null && amount >= normal ? 'limit' : '';
}
export function redactContact(message = '') {
  return String(message)
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[hidden]')
    .replace(/(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|no|net|org|io|co|me|app|eu|uk)(?:\/[^\s]*)?/gi, '[hidden]')
    .replace(/(?:\+\d{1,3}[\s.-]?)?(?:\(?\d\)?[\s.-]?){8,15}/g, '[hidden]');
}
export function hasContactDetails(message) { return redactContact(message) !== String(message); }
export function isOfferCurrent(offer, now = Date.now()) {
  return Boolean(offer?.quote?.revision && ['OFFERED', 'ACCEPTED'].includes(offer.status) && quoteTiming(offer.quote, now) === 'active');
}
export function cartSignature(summary) {
  return JSON.stringify((summary?.items || []).map(item => ({
    id: String(item.productId), quantity: Number(item.quantity || 1), personCount: item.personCount ?? null,
    options: item.selectedOptions || {}, addons: item.selectedAddons || [], isAddOn: Boolean(item.isAddOn),
  })));
}
export function offerMatchesCheckout(binding, cart, form) {
  if (!binding || binding.vendorId !== String(cart.vendor.id)) return false;
  if (binding.deliveryDate !== form.date) return false;
  if (binding.deliveryTime.slice(0, 5) !== String(form.time || '').slice(0, 5)) return false;
  const formPostal = String(form.deliveryPostalCode || cart.orderSummary.deliveryAddress || '').trim();
  if (binding.postalCode && formPostal && binding.postalCode !== formPostal) return false;
  if (binding.itemsSignature !== cartSignature(cart.orderSummary)) return false;
  const mainItems = (cart.orderSummary.items || []).filter(item => !item.isAddOn);
  if (mainItems.length > 1) {
    const sumGuests = mainItems.reduce((sum, item) => sum + Number(item.personCount || 0), 0);
    return sumGuests === Number(binding.personCount) || Number(cart.orderSummary.personCount) === Number(binding.personCount);
  }
  return binding.personCount === Number(cart.orderSummary.personCount) && binding.personCount === Number(form.personCount ?? cart.orderSummary.personCount);
}
export function restoreCatalogueSummary(summary) {
  return { ...summary, suspendedOffer: summary.offer || summary.suspendedOffer || null, offer: null, offerRemoved:true, pricing: null, availability: null, previewItems: [],
    items: summary.items.map(item => item.catalogueUnitPrice == null ? item : { ...item, unitPrice: item.catalogueUnitPrice, price: 0 }) };
}
export function acceptedOfferCart(request) {
  if (request?.status !== 'ACCEPTED' || !isOfferCurrent(request) || !request.checkoutSnapshot?.items?.length || !request.checkoutSnapshot.vendor?.slug) throw new Error('Invalid accepted offer snapshot.');
  const snapshot = request.checkoutSnapshot;
  const main = snapshot.items.filter(item => !item.isAddOn);
  const isTotalBased = main.length > 1 || (request.quote?.totalPrice != null && Number(request.quote.totalPrice) > 0 && Number(request.normalTotal || 0) > 0);
  if (main.length < 1 || snapshot.items.some(item => !Number.isFinite(Number(item.catalogueUnitPrice)) || Number(item.catalogueUnitPrice) <= 0)) {
    throw new Error("Invalid negotiated cart prices.");
  }
  if (!isTotalBased && (main.length !== 1 || Number(main[0].quantity) !== 1 || main[0].pricingType !== "per-person" || Number(main[0].unitPrice) !== Number(request.quote.pricePerPerson))) {
    throw new Error("Invalid negotiated cart prices.");
  }
  if (!Number.isSafeInteger(Number(request.personCount)) || Number(request.personCount) <= 0) throw new Error('Invalid agreed guest count.');
  const items = snapshot.items.map(item => {
    const itemPersonCount = item.isAddOn ? null : Number(item.personCount || request.personCount || 1);
    return {
      ...item,
      ...(!item.isAddOn ? { personCount: itemPersonCount } : {}),
      id: item.id || item.productId,
      price: 0,
      details: [],
      isAddOn: Boolean(item.isAddOn),
    };
  });
  const normalTotal = Number(request.normalTotal || snapshot.normalTotal || 0) || undefined;
  const agreedTotal = Number(request.quote?.totalPrice || request.agreedTotal || snapshot.agreedTotal || 0) || undefined;
  const discountAmount = Number(request.quote?.discountAmount ?? request.discountAmount ?? snapshot.discountAmount ?? 0) || 0;
  const summary = { items, deliveryDate: request.deliveryDate, deliveryTime: request.deliveryTime, personCount: request.personCount, deliveryAddress: request.postalCode, tipRate: 0, vendorNote: '', pricing: null, previewItems: [], availability: null };
  summary.offer = {
    requestId: request.id,
    requestRevision: request.revision,
    quoteRevision: request.quote.revision,
    expiresAt: request.quote.expiresAt,
    startsAt: request.quote.startsAt,
    vendorId: String(snapshot.vendor.id),
    deliveryDate: request.deliveryDate,
    deliveryTime: request.deliveryTime,
    personCount: request.personCount,
    postalCode: request.postalCode,
    itemsSignature: cartSignature(summary),
    pricePerPerson: request.quote.pricePerPerson,
    ...(normalTotal ? { normalTotal } : {}),
    ...(agreedTotal ? { agreedTotal } : {}),
    discountAmount,
  };
  return { vendor: snapshot.vendor, orderSummary: summary };
}

export function verifyOfferPreview(preview, offer) {
  const evidence = preview?.offerBinding;
  const expectedFood = (offer?.agreedTotal != null && Number(offer.agreedTotal) > 0)
    ? Number(offer.agreedTotal)
    : Number(offer.pricePerPerson) * offer.personCount;
  const expectedTotal = expectedFood + Number(preview?.pricing?.addOnsTotal || 0) + Number(preview?.pricing?.deliveryFee || 0) + Number(preview?.pricing?.tipAmount || 0) + Number(preview?.pricing?.serviceFee || 0);
  return Boolean(
    preview?.pricing &&
    String(evidence?.requestId) === String(offer.requestId) &&
    evidence?.quoteRevision === offer.quoteRevision &&
    Number.isFinite(Number(evidence?.foodTotal)) &&
    Math.abs(Number(evidence.foodTotal) - expectedFood) <= .02 &&
    Number.isFinite(Number(preview.pricing.grandTotal)) &&
    Math.abs(Number(preview.pricing.grandTotal) - expectedTotal) <= .02
  );
}
