import test from 'node:test';import assert from 'node:assert/strict';import {modificationPaymentLink} from './modificationPaymentLink.js';
test('reauthorization only opens a server-provided approved hosted checkout, not an unimplemented/full-order route',()=>{
 assert.equal(modificationPaymentLink('https://checkout.dintero.com/v1/view/test/'),'https://checkout.dintero.com/v1/view/test/');
 for(const url of ['/payment/50','javascript:alert(1)','https://evil.example/payment/50','https://checkout.dintero.com.evil.example','https://user:pass@checkout.dintero.com','http://checkout.dintero.com','','//evil.example'])assert.equal(modificationPaymentLink(url),null);
});

test('implemented difference route requires an adjustment ID and drops untrusted amount parameters',()=>{
 assert.equal(modificationPaymentLink('/orders/50/pay-difference?adjustmentId=12&amount=1'),'/orders/50/pay-difference?adjustmentId=12');assert.equal(modificationPaymentLink('/orders/50/pay-difference'),null);
});
