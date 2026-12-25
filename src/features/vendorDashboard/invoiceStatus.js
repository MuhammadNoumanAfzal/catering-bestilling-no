const STATES = {
  PAID: ['paid', 'Paid'], CAPTURED: ['paid', 'Paid'], PAYMENT_PAID: ['paid', 'Paid'],
  AUTHORIZED: ['reserved', 'Payment reserved'], RESERVED: ['reserved', 'Payment reserved'],
  PENDING: ['pending', 'Pending'], PAYMENT_PENDING: ['pending', 'Pending'], UNPAID: ['pending', 'Pending'],
  OVERDUE: ['overdue', 'Overdue'], PAYMENT_OVERDUE: ['overdue', 'Overdue'],
  CANCELLED: ['canceled', 'Cancelled'], CANCELED: ['canceled', 'Cancelled'],
  REFUNDED: ['refunded', 'Refunded'], PAYMENT_REPORTED: ['reported', 'Payment reported'], REPORTED: ['reported', 'Payment reported'],
  REJECTED: ['rejected', 'Rejected'], FAILED: ['failed', 'Failed'],
};

export function mapInvoicePaymentStatus(paymentStatus, orderStatus) {
  const order = String(orderStatus ?? '').trim().toUpperCase().replace(/[-\s]+/g, '_');
  const payment = String(paymentStatus ?? '').trim().toUpperCase().replace(/[-\s]+/g, '_');
  // Cancellation must be reflected even when an old invoice still says pending.
  const state = (order === 'CANCELLED' || order === 'CANCELED') && !['PAID', 'CAPTURED', 'REFUNDED'].includes(payment) ? order : payment;
  const [key, label] = STATES[state] || ['unknown', 'Status unavailable'];
  return { raw: paymentStatus || orderStatus || '', key, label };
}

export function invoiceStatusLabel(statusKey, language) {
  const labels = {
    paid: ['Paid', 'Betalt'],
    reserved: ['Payment reserved', 'Betaling reservert'],
    pending: ['Pending', 'Venter på betaling'],
    overdue: ['Overdue', 'Forfalt'],
    canceled: ['Cancelled', 'Kansellert'],
    refunded: ['Refunded', 'Refundert'],
    reported: ['Payment reported', 'Betaling rapportert'],
    rejected: ['Rejected', 'Avslått'],
    failed: ['Failed', 'Mislyktes'],
    unknown: ['Status unavailable', 'Status utilgjengelig'],
  };
  return (labels[statusKey] || labels.unknown)[/^(nb|no|nn)/i.test(language || '') ? 1 : 0];
}
