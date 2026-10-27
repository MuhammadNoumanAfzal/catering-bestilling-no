import { formatMoney, parseMoney } from "../pricing/formatMoney.js";
import { invoiceRevisionsMatch } from "../order/utils/invoiceRevision.js";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { graphqlRequest } from "../../lib/api/graphqlClient";
import { getStoredAccessToken } from "../../lib/auth/authSession";
import i18n from "../../i18n";
import { customerInvoiceHistory } from "./customerInvoiceHistory.js";
import { getOrderDisplayGuestCount } from "./orderItemDetails.js";
import { buildInvoiceRows, mapInvoiceApiRows, resolveInvoiceAmount } from "./components/invoices/invoiceAmounts";
import { formatInvoiceDeliveryAddress } from "./components/invoices/invoiceDeliveryAddress";

const DEFAULT_RECEIPT_UPLOAD_ENDPOINT =
  "https://api.gocatering.no/api/upload-receipt/";

const RECEIPT_UPLOAD_ENDPOINT =
  import.meta.env.VITE_RECEIPT_UPLOAD_URL ??
  DEFAULT_RECEIPT_UPLOAD_ENDPOINT;

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_RECEIPT_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_RECEIPT_UPLOAD_PRESET ??
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

const FETCH_INVOICES_QUERY = `
  query FetchInvoices(
    $status: String
    $search: String
    $dateFrom: Date
    $dateTo: Date
    $first: Int
    $after: String
  ) {
    invoiceSummary {
      totalInvoices
      paidInvoices
      unpaidInvoices
      overdueInvoices
      totalSpent
      thisMonthSpent
      pendingAmount
      overdueAmount
    }
    clientOrders(
      status: $status
      search: $search
      dateFrom: $dateFrom
      dateTo: $dateTo
      first: $first
      after: $after
    ) {
      totalCount
      edges {
        cursor
        node {
          id
          invoiceNumber
          invoiceRevision
          status
          issuedOn
          dueDate
          paidOn
          currency
          pdfUrl
          pricing {
            pricesIncludeVat
            taxRate
            subtotal
            taxAmount
            deliveryFee
            addOnsTotal
            tipAmount
            grandTotal
            amountPaid
            amountDue
          }
          vendor {
            id
            name
            slug
            logoUrl
          }
          order {
            id
            eventName
            dueDate
            finalPrice
            pricing {
              pricesIncludeVat
              taxRate
              grandTotal
              amountDue
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

const GET_INVOICE_DETAIL_QUERY = `
  query GetInvoiceDetail($invoiceId: ID!) {
    invoice(id: $invoiceId) {
      id
      invoiceNumber
      invoiceRevision
      paymentStatus
      lineItems {
        id
        label
        description
        quantity
        personCount
        unitPrice
        totalPrice
      }
      paymentMethod
      paymentReference
      dueDate
      issuedAt
      paidAt
      verifiedAt
      rejectedAt
      customerName
      customerEmail
      customerPhone
      orderId
      orderNumber
      order {
        id
        eventName
        eventDate
        personCount
        deliveryAddress
        deliverySuite
        deliveryPostalCode
        deliveryCity
        deliveryAddressStr
        orderNotes
        pricing { tipAmount serviceFee discountAmount }
        items {
          id productName personCount addOnType quantity pricingType unitPrice
          lineSubtotal lineTotal specialInstructions selectedOptions
          selectedAddons { name unitPrice quantity totalPrice }
        }
      }
      vendorId
      vendorName
      canViewInvoice
      canPayInvoice
      canReportPayment
      payableAfterVendorAcceptance
      subtotal {
        amount
        currency
        formatted
      }
      taxAmount {
        amount
        currency
        formatted
      }
      deliveryFee {
        amount
        currency
        formatted
      }
      grandTotal {
        amount
        currency
        formatted
      }
      amountPaid {
        amount
        currency
        formatted
      }
      amountDue {
        amount
        currency
        formatted
      }
      bankDetails {
        accountName
        accountNumber
        iban
        swiftCode
        bankName
        instructions
      }
      paymentReport {
        paymentDate
        transferReference
        note
        receiptUrl
        reportedAt
        reportedByCustomerId
      }
      paymentHistory {
        id
        action
        actorType
        actorId
        actorName
        fromStatus
        toStatus
        note
        createdAt
      }
    }
  }
`;

// Older invoices can reference legacy delivery-area records that the API cannot
// serialize. This lightweight query keeps the invoice usable in that case.
const GET_INVOICE_DETAIL_COMPATIBILITY_QUERY = `
  query GetInvoiceDetailCompatibility($invoiceId: ID!) {
    invoice(id: $invoiceId) {
      id
      invoiceNumber
      invoiceRevision
      paymentStatus
      paymentMethod
      paymentReference
      dueDate
      issuedAt
      paidAt
      customerName
      customerEmail
      customerPhone
      orderId
      orderNumber
      vendorId
      vendorName
      canViewInvoice
      canPayInvoice
      canReportPayment
      payableAfterVendorAcceptance
      subtotal {
        amount
        currency
        formatted
      }
      taxAmount {
        amount
        currency
        formatted
      }
      deliveryFee {
        amount
        currency
        formatted
      }
      grandTotal {
        amount
        currency
        formatted
      }
      amountPaid {
        amount
        currency
        formatted
      }
      amountDue {
        amount
        currency
        formatted
      }
    }
  }
`;

function isLegacyDeliveryAreaError(error) {
  const message = String(error?.technicalMessage || error?.message || "").toLowerCase();
  return message.includes("deliveryarea") && message.includes("attribute 'name'");
}

const GET_INVOICE_ORDER_FALLBACK_QUERY = `
  query GetInvoiceOrderFallback($orderId: ID!) {
    clientOrder(id: $orderId) {
      id
      eventName
      finalPrice
      grandTotal
      personCount
      deliveryAddressStr
      deliveryAddress
      deliverySuite
      deliveryPostalCode
      deliveryCity
      orderNotes
      eventDate
      eventTime
      pricing {
        pricesIncludeVat
        taxRate
        discountAmount
        serviceFee
        subtotal
        taxAmount
        deliveryFee
        addOnsTotal
        tipAmount
        grandTotal
        amountPaid
        amountDue
      }
      items {
        id
        productName
        personCount
        addOnType
        quantity
        pricingType
        unitPrice
        totalPrice
        lineSubtotal
        lineTax
        lineTotal
        specialInstructions
        selectedOptions
        selectedAddons {
          name
          unitPrice
          quantity
          totalPrice
        }
      }
    }
  }
`;

const REPORT_INVOICE_PAYMENT_MUTATION = `
  mutation ReportInvoicePayment($input: ReportInvoicePaymentInput!) {
    reportInvoicePayment(input: $input) {
      success
      message
      invoice {
        id
        invoiceNumber
        invoiceRevision
        paymentStatus
        canReportPayment
        canPayInvoice
        paymentReport {
          paymentDate
          transferReference
          note
          receiptUrl
          reportedAt
        }
      }
      payment {
        id
        paymentStatus
        settlementStatus
        paymentReportedAt
      }
    }
  }
`;

function formatDate(value) {
  if (!value) {
    return "";
  }

  try {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(
      `${i18n.resolvedLanguage || i18n.language || "en"}`.startsWith("no")
        ? "nb-NO"
        : "en-GB",
      {
      day: "2-digit",
      month: "short",
      year: "numeric",
      },
    ).format(date);
  } catch {
    return value;
  }
}

function formatDateTime(value) {
  if (!value) {
    return "";
  }

  try {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(
      `${i18n.resolvedLanguage || i18n.language || "en"}`.startsWith("no")
        ? "nb-NO"
        : "en-GB",
      {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      },
    ).format(date);
  } catch {
    return value;
  }
}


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

  const normalized = message.toLowerCase();

  if (
    normalized ===
    "vennligst overfor beløpet til vår bankkonto innen forfallsdato. oppgi fakturanummer som referanse."
  ) {
    return "Please transfer the amount to our bank account before the due date. Use the invoice number as the payment reference.";
  }

  return message;
}

function toNumber(value) {
  return parseMoneyAmount(value);
}

function parseMoneyAmount(value) {
  return parseMoney(value);
}

const resolveGrossInvoiceAmount = resolveInvoiceAmount;


function formatFlexibleMoney(value, currency = "NOK") {
  return formatMoney(value, currency);
}

function titleizeStatus(value) {
  return `${value ?? ""}`
    .replace(/^payment[-_]/i, "")
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase()) || "Unknown";
}

function mapInvoiceStatus(status) {
  const normalized = `${status ?? ""}`.trim().toLowerCase();

  if (normalized === "payment-paid" || normalized === "paid") {
    return { raw: status || "payment-paid", key: "paid", label: "Paid" };
  }

  if (
    normalized === "payment-pending" ||
    normalized === "pending" ||
    normalized === "unpaid"
  ) {
    return {
      raw: status || "payment-pending",
      key: "pending",
      label: "Pending",
    };
  }

  if (normalized === "payment-reported" || normalized === "payment_reported") {
    return {
      raw: status || "payment-reported",
      key: "reported",
      label: "Payment Reported",
    };
  }

  if (normalized === "payment-overdue" || normalized === "overdue") {
    return {
      raw: status || "payment-overdue",
      key: "overdue",
      label: "Overdue",
    };
  }

  if (normalized === "rejected") {
    return {
      raw: status || "rejected",
      key: "rejected",
      label: "Rejected",
    };
  }

  return {
    raw: status || "",
    key: normalized || "unknown",
    label: titleizeStatus(status),
  };
}

function buildOverview(summary = {}) {
  return [
    {
      labelKey: "vendorPanel.invoices.overview.totalInvoices",
      value: summary.totalInvoices ?? 0,
    },
    {
      labelKey: "vendorPanel.invoices.overview.paidInvoices",
      value: summary.paidInvoices ?? 0,
    },
    {
      labelKey: "vendorPanel.invoices.overview.unpaidInvoices",
      value: summary.unpaidInvoices ?? 0,
    },
    {
      labelKey: "vendorPanel.invoices.overview.overdueInvoices",
      value: summary.overdueInvoices ?? 0,
    },
  ];
}

function buildTotals(summary = {}) {
  return [
    {
      labelKey: "vendorPanel.invoices.overview.totalSpent",
      value: formatMoney(summary.totalSpent),
    },
    {
      labelKey: "vendorPanel.invoices.overview.thisMonth",
      value: formatMoney(summary.thisMonthSpent),
    },
    {
      labelKey: "vendorPanel.invoices.overview.pendingAmount",
      value: formatMoney(summary.pendingAmount),
    },
    {
      labelKey: "vendorPanel.invoices.overview.overdueAmount",
      value: formatMoney(summary.overdueAmount),
    },
  ];
}

function mapInvoiceListNode(node) {
  const pricing = node.pricing || {};
  const status = mapInvoiceStatus(node.status);
  const currency = node.currency || "NOK";
  const orderId = node.id || node.order?.id || "";
  const grossAmount = resolveGrossInvoiceAmount(node, pricing);

  return {
    id: orderId,
    orderId,
    invoiceNumber: node.invoiceNumber || `Invoice ${orderId}`,
    invoiceNumberShort: node.invoiceNumber || orderId,
    status: status.label,
    statusKey: status.key,
    statusRaw: status.raw,
    issuedOn: formatDate(node.issuedOn),
    issuedOnRaw: node.issuedOn || "",
    dueOn: formatDate(node.dueDate),
    dueDateRaw: node.dueDate || "",
    paidOn: formatDate(node.paidOn),
    paidOnRaw: node.paidOn || "",
    subtotal: formatMoney(pricing.subtotal ?? node.subtotal, currency),
    tax: formatMoney(pricing.taxAmount ?? node.taxAmount, currency),
    deliveryFee: formatMoney(pricing.deliveryFee ?? node.deliveryFee, currency),
    tip: formatMoney(pricing.tipAmount ?? node.tipAmount, currency),
    amount: formatMoney(grossAmount, currency),
    paidAmount: formatMoney(pricing.amountPaid ?? node.paidAmount, currency),
    dueAmount: formatMoney(toNumber(pricing.amountDue ?? node.dueAmount) || grossAmount, currency),
    amountRaw: grossAmount,
    currency,
    pdfUrl: node.pdfUrl || "",
    vendor: node.vendor?.name || "Catering partner",
    vendorSlug: node.vendor?.slug || "",
    vendorLogoUrl: node.vendor?.logoUrl || "",
    event: node.order?.eventName || "Event",
    eventDate: formatDate(node.order?.dueDate),
    eventDateRaw: node.order?.dueDate || "",
  };
}

function mapInvoiceOrderFallback(orderNode = {}, currency = "NOK") {
  const pricing = orderNode?.pricing || {};

  return {
    eventName: orderNode?.eventName || "",
    eventDate: formatDate(orderNode?.eventDate),
    personCount: orderNode ? getOrderDisplayGuestCount(orderNode) : 0,
    deliveryAddressStr: formatInvoiceDeliveryAddress(orderNode),
    orderNotes: orderNode?.orderNotes || "",
    tipAmount: formatFlexibleMoney(pricing?.tipAmount, currency),
    lineItems: buildInvoiceRows(orderNode).map((item) => ({
      ...item, description: [item.description, item.personCount ? i18n.t("orders.lineGuests", { count: item.personCount, defaultValue: "{{count}} guests" }) : ""].filter(Boolean).join("\n"),
      unitPrice: formatMoney(item.unitPrice), totalPrice: formatMoney(item.totalPrice),
      amountRaw: item.totalPrice,
    })),
  };
}

function mapInvoiceDetail(node, orderFallback = null) {
  if (!invoiceRevisionsMatch(node.invoiceRevision, orderFallback?.invoiceRevision)) {
    throw new Error(i18n.resolvedLanguage?.startsWith("en")
      ? "The invoice is updating after an order change. Please try again."
      : "Fakturaen oppdateres etter en bestillingsendring. Prøv igjen.");
  }
  const bankDetails = node.bankDetails || {};
  const status = mapInvoiceStatus(node.paymentStatus || node.status);
  const currency =
    node.grandTotal?.currency ||
    node.amountDue?.currency ||
    node.amountPaid?.currency ||
    node.subtotal?.currency ||
    "NOK";
  const fallbackOrder = mapInvoiceOrderFallback(orderFallback || {}, currency);
  const lineItems = Array.isArray(node.lineItems) && node.lineItems.length
    ? mapInvoiceApiRows(node.lineItems, orderFallback || {}).map((item) => ({
      ...item, description: [item.description, item.personCount ? i18n.t("orders.lineGuests", { count: item.personCount, defaultValue: "{{count}} guests" }) : ""].filter(Boolean).join("\n"),
      amountRaw: item.totalPrice, unitPrice: formatMoney(item.unitPrice), totalPrice: formatMoney(item.totalPrice),
    }))
    : fallbackOrder.lineItems;
  const grossAmount = resolveGrossInvoiceAmount({
    ...node,
    order: orderFallback || node.order,
  }, node.pricing || {});

  return {
    id: node.id || "",
    orderId: node.orderId || "",
    invoiceNumber: node.invoiceNumber || node.id || "Invoice",
    orderNumber: node.orderNumber || node.invoiceNumber || node.id || "",
    status: status.label,
    statusKey: status.key,
    statusRaw: status.raw,
    issuedOn: formatDate(node.issuedAt || node.issueDate || node.issuedOn),
    dueOn: formatDate(node.dueDate),
    paidOn: formatDate(node.paidAt || node.paidOn),
    paidOnRaw: node.paidAt || node.paidOn || "",
    issuedAtRaw: node.issuedAt || node.issueDate || node.issuedOn || "",
    dueDateRaw: node.dueDate || "",
    verifiedAt: formatDateTime(node.verifiedAt),
    rejectedAt: formatDateTime(node.rejectedAt),
    subtotal:
      formatMoney(node.subtotal),
    taxAmount:
      formatMoney(node.taxAmount),
    deliveryFee:
      formatMoney(node.deliveryFee),
    tipAmount: fallbackOrder.tipAmount || formatMoney(0, currency),
    totalAmount: formatMoney(grossAmount, currency),
    amountMismatch: lineItems.length > 0 && Math.abs(
      lineItems.reduce((sum, item) => sum + item.amountRaw, 0) +
      parseMoney(node.deliveryFee) + parseMoney(orderFallback?.pricing?.tipAmount) +
      parseMoney(orderFallback?.pricing?.serviceFee) - parseMoney(orderFallback?.pricing?.discountAmount) - grossAmount
    ) > 0.01,
    paidAmount:
      formatMoney(node.amountPaid),
    dueAmount: formatMoney(parseMoneyAmount(node.amountDue) || grossAmount, currency),
    paymentType: node.paymentMethod || node.paymentType || "",
    paymentMethod: node.paymentMethod || "",
    canViewInvoice: Boolean(node.canViewInvoice ?? true),
    canPayInvoice: Boolean(node.canPayInvoice),
    canReportPayment: Boolean(node.canReportPayment),
    payableAfterVendorAcceptance: Boolean(node.payableAfterVendorAcceptance),
    transactionReference:
      node.paymentReference ||
      node.invoiceNumber ||
      node.orderNumber ||
      node.transactionReference ||
      "",
    note: node.note || fallbackOrder.orderNotes || "",
    bankTransferInstructions:
      translateBankInstructions(
        node.bankTransferInstructions || bankDetails.instructions || "",
      ),
    bankAccountName: node.bankAccountName || bankDetails.accountName || "",
    bankAccountNumber:
      node.bankAccountNumber || bankDetails.accountNumber || "",
    iban: node.iban || bankDetails.iban || "",
    swiftCode: node.swiftCode || bankDetails.swiftCode || "",
    bankName: bankDetails.bankName || "",
    vendor: {
      id: node.vendorId || node.vendor?.id || "",
      name: node.vendorName || node.vendor?.name || "",
      slug: node.vendor?.slug || "",
      logoUrl: node.vendor?.logoUrl || "",
      companyName: node.vendor?.companyName || node.vendorName || "",
    },
    order: {
      id: node.order?.id || node.orderId || "",
      status: node.order?.status || "",
      acceptedAt: node.order?.acceptedAt || "",
      acceptedAtLabel: formatDateTime(node.order?.acceptedAt),
      eventName:
        fallbackOrder.eventName ||
        node.orderNumber ||
        node.invoiceNumber ||
        "",
      eventDate: fallbackOrder.eventDate || formatDate(node.dueDate),
      personCount: fallbackOrder.personCount || 0,
      deliveryAddressStr: fallbackOrder.deliveryAddressStr || "",
      deliveryStreet: orderFallback?.deliveryAddress || "",
      deliverySuite: orderFallback?.deliverySuite || "",
      deliveryPostalCode: orderFallback?.deliveryPostalCode || "",
      deliveryCity: orderFallback?.deliveryCity || "",
    },
    billingAddress: {
      address: "",
      country: "",
      phone: node.customerPhone || "",
    },
    customer: {
      name: node.customerName || "",
      email: node.customerEmail || "",
      phone: node.customerPhone || "",
    },
    paymentReport: node.paymentReport
      ? {
          paymentDate: node.paymentReport.paymentDate || "",
          transferReference: node.paymentReport.transferReference || "",
          note: node.paymentReport.note || "",
          receiptUrl: node.paymentReport.receiptUrl || "",
          reportedAt: node.paymentReport.reportedAt || "",
          reportedAtLabel: formatDateTime(node.paymentReport.reportedAt),
          reportedByCustomerId: node.paymentReport.reportedByCustomerId || "",
        }
      : null,
    paymentHistory: Array.isArray(node.paymentHistory)
      ? customerInvoiceHistory(node.paymentHistory).map((item) => ({
          id: item?.id || "",
          action: item?.action || "",
          actorType: item?.actorType || "",
          actorId: item?.actorId || "",
          actorName: item?.actorName || "",
          fromStatus: item?.fromStatus || "",
          toStatus: item?.toStatus || "",
          note: item?.note || "",
          createdAt: item?.createdAt || "",
          createdAtLabel: formatDateTime(item?.createdAt),
        }))
      : [],
    settlement: node.settlement
      ? {
          id: node.settlement.id || "",
          settlementNumber: node.settlement.settlementNumber || "",
          status: titleizeStatus(node.settlement.status),
          fundedAt: formatDateTime(node.settlement.fundedAt),
          readyForPayoutAt: formatDateTime(node.settlement.readyForPayoutAt),
          settledAt: formatDateTime(node.settlement.settledAt),
          vendorPayable:
            formatMoney(node.settlement.vendorPayable),
          commission: node.settlement.commissionRecord
            ? {
                id: node.settlement.commissionRecord.id || "",
                status: titleizeStatus(node.settlement.commissionRecord.status),
                model:
                  node.settlement.commissionRecord.commissionModel || "",
                ratePercent:
                  node.settlement.commissionRecord.ratePercent === 0 ||
                  node.settlement.commissionRecord.ratePercent
                    ? `${node.settlement.commissionRecord.ratePercent}%`
                    : "",
                grossCommission:
                  formatMoney(node.settlement.commissionRecord.grossCommission),
                fixedFee:
                  formatMoney(node.settlement.commissionRecord.fixedFee),
                vatOnCommission:
                  formatMoney(node.settlement.commissionRecord.vatOnCommission),
                totalCommission:
                  formatMoney(node.settlement.commissionRecord.totalCommission),
                lockedAt: formatDateTime(
                  node.settlement.commissionRecord.lockedAt,
                ),
              }
            : null,
        }
      : null,
    lineItems,
  };
}

async function uploadReceiptFile(file) {
  if (!(file instanceof File)) {
    throw new Error("Please choose a valid receipt file.");
  }

  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_RECEIPT_UPLOAD_PRESET) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_RECEIPT_UPLOAD_PRESET);
    formData.append("resource_type", "auto");
    formData.append("folder", "invoice-receipts");

    let response;

    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`,
        {
          method: "POST",
          body: formData,
        },
      );
    } catch {
      throw new Error(
        "Could not upload the receipt to Cloudinary. Please check your internet connection or Cloudinary preset settings.",
      );
    }

    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload?.secure_url) {
      throw new Error(
        payload?.error?.message ||
          "Cloudinary receipt upload failed. Please verify your upload preset allows unsigned uploads for images and PDFs.",
      );
    }

    return payload.secure_url;
  }

  const accessToken = getStoredAccessToken();

  if (!accessToken) {
    throw new Error("Please sign in again before uploading a receipt.");
  }

  const formData = new FormData();
  formData.append("file", file);

  let response;

  try {
    response = await fetch(RECEIPT_UPLOAD_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `JWT ${accessToken}`,
      },
      body: formData,
    });
  } catch {
    throw new Error(
      "Receipt upload failed before reaching the server. Add Cloudinary config or verify the receipt upload endpoint is reachable.",
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success || !payload?.receiptUrl) {
    throw new Error(
      payload?.message || "Receipt upload failed. Please try again.",
    );
  }

  return payload.receiptUrl;
}

export const fetchInvoices = createAsyncThunk(
  "invoices/fetchInvoices",
  async (filters = {}, { rejectWithValue }) => {
    try {
      const response = await graphqlRequest({
        query: FETCH_INVOICES_QUERY,
        variables: {
          status: filters.status ?? null,
          search: filters.search ?? null,
          dateFrom: filters.dateFrom ?? null,
          dateTo: filters.dateTo ?? null,
          first: filters.first ?? 100,
          after: filters.after ?? null,
        },
      });

      const summary = response.invoiceSummary || {};
      const connection = response.clientOrders || {};

      return {
        records: (connection.edges || []).map((edge) =>
          mapInvoiceListNode(edge.node || {}),
        ),
        overview: buildOverview(summary),
        totals: buildTotals(summary),
        totalCount: connection.totalCount ?? 0,
      };
    } catch (error) {
      return rejectWithValue(error.message || "Failed to load invoices.");
    }
  },
);

export const fetchInvoiceDetail = createAsyncThunk(
  "invoices/fetchInvoiceDetail",
  async (invoiceId, { rejectWithValue }) => {
    try {
      let response;

      try {
        response = await graphqlRequest({
          query: GET_INVOICE_DETAIL_QUERY,
          variables: { invoiceId },
        });
      } catch (error) {
        if (!isLegacyDeliveryAreaError(error)) {
          throw error;
        }

        response = await graphqlRequest({
          query: GET_INVOICE_DETAIL_COMPATIBILITY_QUERY,
          variables: { invoiceId },
        });
      }

      if (!response.invoice?.id) {
        throw new Error("Invoice details not found.");
      }

      let orderFallback = response.invoice.order || null;

      if (!orderFallback && response.invoice?.orderId) {
        orderFallback = await graphqlRequest({
          query: GET_INVOICE_ORDER_FALLBACK_QUERY,
          variables: { orderId: response.invoice.orderId },
        })
          .then((payload) => payload?.clientOrder || null)
          .catch(() => null);
      }

      return mapInvoiceDetail(response.invoice, orderFallback);
    } catch (error) {
      return rejectWithValue(
        error.message || "Failed to load invoice details.",
      );
    }
  },
);

export const reportInvoicePayment = createAsyncThunk(
  "invoices/reportInvoicePayment",
  async (
    { invoiceId, input, receiptFile = null },
    { rejectWithValue },
  ) => {
    try {
      let receiptUrl = input?.receiptUrl || "";

      if (receiptFile) {
        receiptUrl = await uploadReceiptFile(receiptFile);
      }

      const mutationResponse = await graphqlRequest({
        query: REPORT_INVOICE_PAYMENT_MUTATION,
        variables: {
          input: {
            invoiceId,
            paymentDate: input?.paymentDate,
            transferReference: input?.transferReference || null,
            note: input?.note || null,
            receiptUrl: receiptUrl || null,
          },
        },
      });

      if (!mutationResponse.reportInvoicePayment?.success) {
        throw new Error(
          mutationResponse.reportInvoicePayment?.message ||
            "Unable to report this invoice payment.",
        );
      }

      const detailResponse = await graphqlRequest({
        query: GET_INVOICE_DETAIL_QUERY,
        variables: { invoiceId },
      });

      if (!detailResponse.invoice?.id) {
        throw new Error("Invoice details not found after reporting payment.");
      }

      let orderFallback = null;

      if (detailResponse.invoice?.orderId) {
        orderFallback = await graphqlRequest({
          query: GET_INVOICE_ORDER_FALLBACK_QUERY,
          variables: { orderId: detailResponse.invoice.orderId },
        })
          .then((payload) => payload?.clientOrder || null)
          .catch(() => null);
      }

      return {
        message:
          mutationResponse.reportInvoicePayment?.message ||
          "Invoice payment reported successfully.",
        invoice: mapInvoiceDetail(detailResponse.invoice, orderFallback),
      };
    } catch (error) {
      return rejectWithValue(
        error.message || "Unable to report this invoice payment.",
      );
    }
  },
);

const initialState = {
  records: [],
  overview: buildOverview(),
  totals: buildTotals(),
  totalCount: 0,
  isLoading: false,
  error: null,
  selectedInvoiceDetail: null,
  selectedInvoiceDetailStatus: "idle",
  selectedInvoiceDetailError: null,
  reportPaymentStatus: "idle",
  reportPaymentError: null,
};

const invoicesSlice = createSlice({
  name: "invoices",
  initialState,
  reducers: {
    clearSelectedInvoiceDetail(state) {
      state.selectedInvoiceDetail = null;
      state.selectedInvoiceDetailStatus = "idle";
      state.selectedInvoiceDetailError = null;
      state.reportPaymentStatus = "idle";
      state.reportPaymentError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInvoices.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.isLoading = false;
        state.records = action.payload.records;
        state.overview = action.payload.overview;
        state.totals = action.payload.totals;
        state.totalCount = action.payload.totalCount;
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to load invoices.";
      })
      .addCase(fetchInvoiceDetail.pending, (state) => {
        state.selectedInvoiceDetailStatus = "loading";
        state.selectedInvoiceDetailError = null;
      })
      .addCase(fetchInvoiceDetail.fulfilled, (state, action) => {
        state.selectedInvoiceDetailStatus = "succeeded";
        state.selectedInvoiceDetail = action.payload;
      })
      .addCase(fetchInvoiceDetail.rejected, (state, action) => {
        state.selectedInvoiceDetailStatus = "failed";
        state.selectedInvoiceDetailError =
          action.payload || "Failed to load invoice details.";
      })
      .addCase(reportInvoicePayment.pending, (state) => {
        state.reportPaymentStatus = "loading";
        state.reportPaymentError = null;
      })
      .addCase(reportInvoicePayment.fulfilled, (state, action) => {
        state.reportPaymentStatus = "succeeded";
        state.selectedInvoiceDetail = action.payload.invoice;
      })
      .addCase(reportInvoicePayment.rejected, (state, action) => {
        state.reportPaymentStatus = "failed";
        state.reportPaymentError =
          action.payload || "Unable to report this invoice payment.";
      });
  },
});

export const { clearSelectedInvoiceDetail } = invoicesSlice.actions;

export default invoicesSlice.reducer;
