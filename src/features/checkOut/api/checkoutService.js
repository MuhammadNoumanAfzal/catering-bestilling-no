import {preparePaymentPreferences} from '../../payments/paymentLifecycle.js';
import { rememberOfferOrder } from '../../offers/offerPayment';
import { assertOfferCheckout, fetchOfferCheckoutPreview } from '../../offers/offerCheckout';
import {buildDinteroOrderInput} from "../../payments/dinteroClient.js";
import { graphqlRequest } from "../../../lib/api/graphqlClient";
import i18n from "../../../i18n";
import { parseDeliverySlotResponse } from "./deliverySlotResponse";
import { isAuthAvailabilityError } from "./availabilityErrors";
import { createCheckoutValidationError } from "./checkoutValidationErrors.js";
import { getVendorTotals } from "../components/summary/checkoutSummaryUtils";
import { fetchVendors } from "../../vendor/api/vendorService";
import { adaptApiVendorToProfile } from "../../vendor/api/vendorMappers";
import { isVendorAvailableForPostalCode } from "../../vendor/services/vendorAvailability";
import {
  buildCheckoutPreviewPayload,
  buildPlaceOrderPayload,
  mapCurrentUserToCheckoutProfile,
} from "./checkoutMappers";
import {
  buildCreateOrderVariables,
  PLACE_DINTERO_ORDER_MUTATION,
  PLACED_ORDER_DETAILS_QUERY,
} from "./checkoutMutations";
import {
  GET_CHECKOUT_PREVIEW_QUERY,
  GET_CURRENT_USER_DETAILS_QUERY,
  GET_AVAILABLE_DELIVERY_SLOTS_QUERY,
} from "./checkoutQueries";

function translateBankInstructions(value) {
  const message = `${value ?? ""}`.trim();

  if (!message) {
    return "";
  }

  const isNorwegian = `${i18n.resolvedLanguage || i18n.language || ""}`
    .toLowerCase()
    .startsWith("no");

  if (isNorwegian) {
    return message;
  }

  const normalized = message
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (
    normalized ===
    "vennligst overfor belopet til var bankkonto innen forfallsdato. oppgi fakturanummer som referanse."
  ) {
    return "Please transfer the amount to our bank account before the due date. Use the invoice number as the payment reference.";
  }

  return message;
}

export async function fetchCheckoutAutofillProfile() {
  const response = await graphqlRequest({ query: GET_CURRENT_USER_DETAILS_QUERY });

  if (!response?.me) {
    throw new Error("Unable to load account details.");
  }

  return mapCurrentUserToCheckoutProfile(response.me);
}

export async function fetchAvailableDeliverySlots({ vendorId, date }) {
  if (!vendorId || !date) return [];

  try {
    const response = await graphqlRequest({
      query: GET_AVAILABLE_DELIVERY_SLOTS_QUERY,
      variables: { vendorId, date },
      publicRequest: true,
    });

    return parseDeliverySlotResponse(response);
  } catch (error) {
    if (isAuthAvailabilityError(error)) {
      const authError = new Error(
        "Sign in to view live delivery availability for the selected date.",
      );
      authError.code = "AUTH_REQUIRED";
      throw authError;
    }

    throw error;
  }
}

export async function fetchCheckoutPreview({ cart, checkoutType, formState }) {
  const payload = buildCheckoutPreviewPayload({ cart, checkoutType, formState });
  if(cart.orderSummary.offer) return fetchOfferCheckoutPreview(cart,formState,payload);
  const response = await graphqlRequest({
    query: GET_CHECKOUT_PREVIEW_QUERY,
    variables: { input: payload },
  });

  if (!response?.checkoutPreview) {
    throw new Error(`Unable to calculate checkout totals for ${cart.vendor.name}.`);
  }

  return response.checkoutPreview;
}


async function placeSingleOrder({ cart, checkoutType, formState }) {
  const payload = buildPlaceOrderPayload({ cart, checkoutType, formState });
  const paymentPreferences = await preparePaymentPreferences(graphqlRequest,buildCheckoutPreviewPayload({cart,checkoutType,formState}),formState,checkoutType);
  const variables = buildCreateOrderVariables(buildDinteroOrderInput({...payload,...assertOfferCheckout(cart,formState),...(paymentPreferences?{paymentPreferences}:{})}, window.location.origin));
  const response = await graphqlRequest({
    query: PLACE_DINTERO_ORDER_MUTATION,
    variables,
  });
  const result = response?.placeClientOrder;

  if (!result?.success || result?.availability?.isValid === false) {
    throw createCheckoutValidationError(result?.availability,
      result?.message || `Failed to place order for ${cart.vendor.name}.`,
    );
  }

  if (!result.orderId) throw new Error("The order service did not return an order ID.");
  rememberOfferOrder(result.orderId,cart.orderSummary.offer,cart.orderSummary.offer?.customerId);
  let order = {id: result.orderId};
  // A read failure must never turn an already-created order into a placement retry.
  try {
    const details = await graphqlRequest({query: PLACED_ORDER_DETAILS_QUERY, variables: {id: result.orderId}});
    if (details?.clientOrder?.id) order = details.clientOrder;
  } catch { /* Order details can be refreshed from the customer's Orders page. */ }
  const invoice = {...order, id: order.id, issueDate: order.issuedOn, lineItems: order.lineItems || []};
  const bankDetails = invoice.bankDetails || {};

  return {
    vendorSlug: cart.vendor.slug,
    vendorName: cart.vendor.name,
    orderId: order.id || "",
    paymentUrl: result.paymentUrl || "",
    sessionId: result.sessionId || "",
    orderNumber: order.orderNumber || "",
    orderStatus: order.status || "",
    message: result.message || "Order placed successfully.",
    invoiceId: invoice.id || "",
    invoiceNumber: invoice.invoiceNumber || "",
    invoiceLineItems: invoice.lineItems || [],
    invoiceStatus: invoice.status || "",
    invoiceIssueDate: invoice.issueDate || "",
    invoiceDueDate: invoice.dueDate || "",
    paymentMethod: "DINTERO",
    paymentReference: invoice.paymentReference || "",
    invoicePdfUrl: invoice.pdfUrl || "",
    bankDetails: {
      accountName: bankDetails.accountName || "",
      accountNumber: bankDetails.accountNumber || "",
      iban: bankDetails.iban || "",
      swiftCode: bankDetails.swiftCode || "",
      bankName: bankDetails.bankName || "",
      instructions: translateBankInstructions(bankDetails.instructions || ""),
    },
    pricing: {
      subtotal: invoice.pricing?.subtotal ?? null,
      taxAmount: invoice.pricing?.taxAmount ?? null,
      pricesIncludeVat: invoice.pricing?.pricesIncludeVat ?? true,
      deliveryFee: invoice.pricing?.deliveryFee ?? null,
      addOnsTotal: invoice.pricing?.addOnsTotal ?? null,
      tipAmount: invoice.pricing?.tipAmount ?? null,
      grandTotal: invoice.pricing?.grandTotal ?? null,
      amountPaid: invoice.pricing?.amountPaid ?? null,
      amountDue: invoice.pricing?.amountDue ?? null,
      currency: order.amount?.currency || "NOK",
      formattedTotal:
        order.amount?.formatted ||
        invoice.pricing?.grandTotal ||
        "",
    },
    customer: {
      id: order.customer?.id || "",
      fullName: order.customer?.fullName || "",
      email: order.customer?.email || "",
    },
  };
}

export async function placeCheckoutOrders({ carts, checkoutType, formState }) {
  const postalCode = `${formState.deliveryPostalCode ?? ""}`.trim();
  if (!/^\d{4}$/.test(postalCode)) {
    throw new Error(i18n.t("checkout.postalCodeRequiredForDelivery"));
  }
  // Re-fetch coverage before submission; cart snapshots are not authoritative.
  const vendors = (await fetchVendors()).map(adaptApiVendorToProfile).filter(Boolean);
  for (const cart of carts) {
    const vendor = vendors.find((candidate) => `${candidate.id}` === `${cart.vendor.id}`);
    if (!vendor || !isVendorAvailableForPostalCode(vendor, postalCode)) {
      throw new Error(i18n.t("checkout.vendorOutsideDeliveryArea"));
    }
    const preview = await fetchCheckoutPreview({ cart, checkoutType, formState });
    if (preview.availability?.isValid !== true) {
      throw createCheckoutValidationError(preview.availability, i18n.t("checkout.unavailable"));
    }
    if (!preview.pricing || getVendorTotals({ ...cart, orderSummary: {
      ...cart.orderSummary, pricing: preview.pricing,
    } }).pricingMismatch) {
      throw new Error(i18n.t("checkout.priceMismatch"));
    }
  }
  const successfulOrders = [];

  for (const cart of carts) {
    try {
      const result = await placeSingleOrder({ cart, checkoutType, formState });
      successfulOrders.push(result);
    } catch (error) {
      const successfulOrderIds = successfulOrders
        .map((order) => order.orderId)
        .filter(Boolean);

      const message =
        successfulOrders.length > 0
          ? `Placed ${successfulOrders.length} order(s) successfully (${successfulOrderIds.join(", ")}), but failed on ${cart.vendor.name}: ${error.message}`
          : error.message;

      const partialError = new Error(message);
      partialError.code = error.code;
      partialError.field = error.field;
      partialError.issues = error.issues;
      partialError.availability = error.availability;
      partialError.successfulOrders = successfulOrders;
      throw partialError;
    }
  }

  return successfulOrders;
}
