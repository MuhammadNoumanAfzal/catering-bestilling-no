import {modificationSubmissionGuard} from './modificationSubmission.js';
import {modificationSubmissionInput} from './modificationSubmission.js';
import { graphqlRequest } from "../../../lib/api/graphqlClient";

const GET_CLIENT_ORDER_MODIFY_QUERY = `
  query GetClientOrderDetail($orderId: ID!) {
    clientOrder(id: $orderId) {
      id
      status
      customerPaymentStatus
      deliveryAddress
      deliverySuite
      deliveryCity
      deliveryPostalCode
      deliveryAddressStr
      eventDate
      eventTime
      personCount
      finalPrice
      invoiceRevision
      pricing { subtotal taxAmount deliveryFee tipAmount grandTotal }
      orderNotes
      canModify
      modificationCutoff
      modificationIneligibilityReason
      pendingModificationRequest {
        id
        status
        requestedBy oldTotal newTotal priceDelta appliedInvoiceRevision
        outstandingGap paymentExpiresAt paymentAdjustmentState requiresCustomerReauthorization customerReauthorizationUrl appliedAt requiresAdditionalPayment refundableAmount
        requestedChanges {
          eventDate
          eventTime
          personCount
          deliveryAddress
          deliverySuite
          deliveryCity
          deliveryPostalCode
          orderNotes
        }
        currentSnapshot {
          eventDate
          eventTime
          personCount
        }
        createdOn
      }
      latestModificationRequest {
        id
        status
        requestedBy oldTotal newTotal priceDelta appliedInvoiceRevision
        outstandingGap paymentExpiresAt paymentAdjustmentState requiresCustomerReauthorization customerReauthorizationUrl appliedAt requiresAdditionalPayment refundableAmount
        createdOn
      }
      pendingVendorAdjustment {
        id
        status
        vendorNote
        reason
        proposedEventDate
        proposedDeliveryWindowStart
        proposedDeliveryWindowEnd
        proposedGuestCount
        proposedAddressLine1
        proposedAddressLine2
        proposedCity
        proposedPostalCode
        removedItemsJson
        addedItemsJson
        oldTotal
        newTotal
        createdOn
      }
      latestVendorAdjustment {
        id
        status
        createdOn
        customerResponse
      }
      vendor {
        id
        name
        slug
      }
    }
  }
`;

const REQUEST_CLIENT_ORDER_MODIFICATION_MUTATION = `
  mutation RequestClientOrderModification($input: RequestClientOrderModificationInput!) {
    requestClientOrderModification(input: $input) {
      success
      message
      request {
        id
        status
        requestedBy oldTotal newTotal priceDelta appliedInvoiceRevision
        outstandingGap paymentExpiresAt paymentAdjustmentState requiresCustomerReauthorization customerReauthorizationUrl appliedAt requiresAdditionalPayment refundableAmount
        proposedSnapshot { personCount pricing { subtotal taxAmount deliveryFee tipAmount grandTotal } }
        requestedChanges {
          eventDate
          eventTime
          personCount
          deliveryAddress
          deliverySuite
          deliveryCity
          deliveryPostalCode
          orderNotes
        }
        currentSnapshot {
          eventDate
          eventTime
          personCount
        }
        createdOn
      }
    }
  }
`;

const APPROVE_VENDOR_ORDER_ADJUSTMENT_MUTATION = `mutation ApproveVendorChanges($adjustmentId:ID!,$note:String,$expectedInvoiceRevision:Int!,$idempotencyKey:String!) { approveVendorOrderAdjustment:approveOrderModificationRequest(adjustmentId:$adjustmentId,note:$note,expectedInvoiceRevision:$expectedInvoiceRevision,idempotencyKey:$idempotencyKey) { success message order {id status invoiceRevision} request {id status resolvedOn paymentAdjustmentState appliedAt} }}`;
const REJECT_VENDOR_ORDER_ADJUSTMENT_MUTATION = `mutation RejectVendorChanges($adjustmentId:ID!,$reason:String!,$expectedInvoiceRevision:Int!,$idempotencyKey:String!) { rejectVendorOrderAdjustment:rejectOrderModificationRequest(adjustmentId:$adjustmentId,reason:$reason,expectedInvoiceRevision:$expectedInvoiceRevision,idempotencyKey:$idempotencyKey) { success message request {id status resolvedOn paymentAdjustmentState appliedAt} }}`;

function buildErrorMessage(result, fallbackMessage) {
  return result?.message || fallbackMessage;
}









function mapModificationRequest(request) {
  if (!request?.id) {
    return null;
  }

  return {
    id: request.id,
    status: request.status || "",
    requestedBy: request.requestedBy || "",
    oldTotal: request.oldTotal ?? null,
    newTotal: request.newTotal ?? null,
    priceDelta: request.priceDelta ?? null,
    appliedInvoiceRevision: request.appliedInvoiceRevision ?? null,
    proposedSnapshot: request.proposedSnapshot || null,
    paymentAdjustmentState:request.paymentAdjustmentState || "",
    requiresCustomerReauthorization:request.requiresCustomerReauthorization === true,
    customerReauthorizationUrl:request.customerReauthorizationUrl || "",
    appliedAt:request.appliedAt || null,
    outstandingGap:request.outstandingGap ?? null,
    paymentExpiresAt:request.paymentExpiresAt || null,
    createdOn: request.createdOn || "",
    resolvedOn: request.resolvedOn || request.createdOn || "",
    requestedChanges: {
      eventDate: request.requestedChanges?.eventDate || "",
      eventTime: request.requestedChanges?.eventTime || "",
      personCount: Math.max(1, Number(request.requestedChanges?.personCount ?? 1) || 1),
      deliveryAddress: request.requestedChanges?.deliveryAddress || "",
      deliverySuite: request.requestedChanges?.deliverySuite || "",
      deliveryCity: request.requestedChanges?.deliveryCity || "",
      deliveryPostalCode: request.requestedChanges?.deliveryPostalCode || "",
      orderNotes: request.requestedChanges?.orderNotes || "",
    },
    currentSnapshot: {
      eventDate: request.currentSnapshot?.eventDate || "",
      eventTime: request.currentSnapshot?.eventTime || "",
      personCount: Math.max(1, Number(request.currentSnapshot?.personCount ?? 1) || 1),
    },
  };
}

function mapVendorAdjustment(adjustment) {
  if (!adjustment?.id) {
    return null;
  }

  return {
    id: adjustment.id,
    status: adjustment.status || "",
    vendorNote: adjustment.vendorNote || "",
    reason: adjustment.reason || "",
    proposedEventDate: adjustment.proposedEventDate || "",
    proposedDeliveryWindowStart: adjustment.proposedDeliveryWindowStart || "",
    proposedDeliveryWindowEnd: adjustment.proposedDeliveryWindowEnd || "",
    proposedGuestCount: Math.max(1, Number(adjustment.proposedGuestCount ?? 1) || 1),
    proposedAddressLine1: adjustment.proposedAddressLine1 || "",
    proposedAddressLine2: adjustment.proposedAddressLine2 || "",
    proposedCity: adjustment.proposedCity || "",
    proposedPostalCode: adjustment.proposedPostalCode || "",
    removedItemsJson: Array.isArray(adjustment.removedItemsJson)
      ? adjustment.removedItemsJson
      : [],
    addedItemsJson: Array.isArray(adjustment.addedItemsJson)
      ? adjustment.addedItemsJson
      : [],
    oldTotal: adjustment.oldTotal ?? null,
    newTotal: adjustment.newTotal ?? null,
    createdOn: adjustment.createdOn || "",
    resolvedOn: adjustment.resolvedOn || adjustment.createdOn || "",
    customerResponse: adjustment.customerResponse || "",
  };
}

export function mapOrderToModifyForm(order) {
  if (!order) {
    return null;
  }

  return {
    orderId: order.rawId || order.orderId || order.id || "",
    currentTotal: order.currentTotal ?? order.pricing?.grandTotal ?? order.finalPrice ?? null,
    address: order.deliveryAddress || "",
    addressLine2: order.deliverySuite || "",
    city: order.deliveryCity || "",
    postalCode: order.deliveryPostalCode || "",
    date: order.eventDateRaw || order.date || "",
    time: order.eventTime || "",
    personCount: Number(order.personCount ?? order.person ?? 1) || 1,
    additionalDetails: order.orderNotes || "",
    canModify: order.canModify === true,
    modificationCutoff: order.modificationCutoff || null,
    modificationIneligibilityReason: order.modificationIneligibilityReason || "",
    status: order.status || "",
    customerPaymentStatus: order.customerPaymentStatus || "",
    invoiceRevision: order.invoiceRevision ?? null,
    vendorSlug: order.vendorSlug || order.vendor?.slug || "",
    vendorName: order.vendorName || order.vendor?.name || order.vendor || "",
  };
}

export async function fetchOrderModificationDetails(orderId) {
  const response = await graphqlRequest({
    query: GET_CLIENT_ORDER_MODIFY_QUERY,
    variables: { orderId },
  });
  const order = response?.clientOrder;

  if (!order?.id) {
    throw new Error("Unable to load order modification details.");
  }

  return {
    orderId: order.id,
    status: order.status || "",
    customerPaymentStatus: order.customerPaymentStatus || "",
    address: order.deliveryAddress || "",
    addressLine2: order.deliverySuite || "",
    city: order.deliveryCity || "",
    postalCode: order.deliveryPostalCode || "",
    date: order.eventDate || "",
    time: order.eventTime || "",
    personCount: Math.max(1, Number(order.personCount ?? 1) || 1),
    currentTotal: order.pricing?.grandTotal ?? order.finalPrice ?? null,
    finalPrice: order.finalPrice ?? null,
    invoiceRevision: order.invoiceRevision ?? null,
    pricing: order.pricing || null,
    additionalDetails: order.orderNotes || "",
    canModify: order.canModify === true,
    modificationCutoff: order.modificationCutoff || null,
    modificationIneligibilityReason: order.modificationIneligibilityReason || "",
    pendingModificationRequest: mapModificationRequest(order.pendingModificationRequest),
    latestModificationRequest: mapModificationRequest(order.latestModificationRequest),
    pendingVendorAdjustment: mapVendorAdjustment(order.pendingVendorAdjustment),
    latestVendorAdjustment: mapVendorAdjustment(order.latestVendorAdjustment),
    vendorSlug: order?.vendor?.slug || "",
    vendorName: order?.vendor?.name || "",
  };
}

export async function fetchOrderReviewTarget(orderId) {
  const details = await fetchOrderModificationDetails(orderId);

  if (!details?.vendorSlug) {
    throw new Error("Unable to open the review page for this order.");
  }

  return {
    orderId: details.orderId || orderId,
    vendorSlug: details.vendorSlug,
    vendorName: details.vendorName || "",
    eventDate: details.date || "",
    reviewPath: `/vendor/${details.vendorSlug}/reviews`,
  };
}

export async function submitOrderModification(input) {
  const variables={input:modificationSubmissionInput(input)};
  const response = await graphqlRequest({
    query: REQUEST_CLIENT_ORDER_MODIFICATION_MUTATION,
    variables,
  });
  const result = response?.requestClientOrderModification;

  if (!result?.success) {
    throw new Error(buildErrorMessage(result, "Unable to submit this change request."));
  }

  return {
    mode: "modification-request",
    message: result.message || "Change request submitted successfully.",
    request: mapModificationRequest(result.request),
    order: null,
  };
}

export async function approveVendorOrderAdjustment({ adjustmentId, note = "", expectedInvoiceRevision, idempotencyKey }) {
  modificationSubmissionGuard(expectedInvoiceRevision,idempotencyKey);
  const response = await graphqlRequest({
    query: APPROVE_VENDOR_ORDER_ADJUSTMENT_MUTATION,
    variables: {
      adjustmentId,expectedInvoiceRevision,idempotencyKey,
      note: `${note ?? ""}`.trim() || null,
    },
  });
  const result = response?.approveVendorOrderAdjustment;

  if (!result?.success) {
    throw new Error(buildErrorMessage(result, "Unable to approve the vendor adjustment."));
  }

  return {
    message: result.message || "Adjustment approved successfully.",
    order: result.order || null,
    adjustment: mapVendorAdjustment(result.adjustment || result.request),
  };
}

export async function rejectVendorOrderAdjustment({ adjustmentId, reason, expectedInvoiceRevision, idempotencyKey }) {
  modificationSubmissionGuard(expectedInvoiceRevision,idempotencyKey);
  const response = await graphqlRequest({
    query: REJECT_VENDOR_ORDER_ADJUSTMENT_MUTATION,
    variables: {
      adjustmentId,expectedInvoiceRevision,idempotencyKey,
      reason: `${reason ?? ""}`.trim(),
    },
  });
  const result = response?.rejectVendorOrderAdjustment;

  if (!result?.success) {
    throw new Error(buildErrorMessage(result, "Unable to reject the vendor adjustment."));
  }

  return {
    message: result.message || "Adjustment rejected successfully.",
    adjustment: mapVendorAdjustment(result.adjustment || result.request),
  };
}
