import test from 'node:test';
import assert from 'node:assert/strict';
import { mapInvoicePaymentStatus, invoiceStatusLabel } from './invoiceStatus.js';

test('invoice status reflects payment state and does not infer capture from delivery', () => {
  assert.equal(mapInvoicePaymentStatus('CAPTURED', 'DELIVERED').key, 'paid');
  assert.equal(mapInvoicePaymentStatus('AUTHORIZED', 'DELIVERED').key, 'reserved');
  assert.equal(mapInvoicePaymentStatus(null, 'READY_TO_DELIVER').key, 'unknown');
  assert.equal(mapInvoicePaymentStatus('PENDING', 'CANCELLED').key, 'canceled');
  assert.equal(mapInvoicePaymentStatus('REFUNDED', 'CANCELLED').key, 'refunded');
});

test('payment states have consistent Norwegian and English labels', () => {
  assert.equal(invoiceStatusLabel('reserved', 'nb'), 'Betaling reservert');
  assert.equal(invoiceStatusLabel('canceled', 'no'), 'Avbrutt');
  assert.equal(invoiceStatusLabel('refunded', 'en'), 'Refunded');
  assert.equal(invoiceStatusLabel('unknown', 'nb'), 'Status utilgjengelig');
});
