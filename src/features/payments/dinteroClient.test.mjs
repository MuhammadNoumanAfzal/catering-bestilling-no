import test from 'node:test';
import assert from 'node:assert/strict';
import {checkoutPaymentUrl,paymentState,createDinteroClient,dinteroReturnUrl,buildDinteroOrderInput} from './dinteroClient.js';
test('redirects only to trusted HTTPS Dintero checkout hosts',()=>{
 assert.equal(checkoutPaymentUrl('https://checkout.dintero.com/session/abc'),'https://checkout.dintero.com/session/abc');
 for(const url of ['https://checkout.api.dintero.com/v1/view/abc/','javascript:alert(1)','https://checkout.dintero.com.evil.test','https://user:pass@checkout.dintero.com','http://checkout.dintero.com','https://evil.test'])assert.throws(()=>checkoutPaymentUrl(url));
});
test('only backend PAID means paid; pending and failed are never success',()=>{
 assert.equal(paymentState({customerPaymentStatus:'PAID'}),'paid');
 for(const status of ['PENDING','UNPAID','PARTIALLY_PAID'])assert.equal(paymentState({customerPaymentStatus:status}),'pending');
 assert.equal(paymentState({customerPaymentStatus:'FAILED'}),'retry');
 for(const status of ['CANCELLED','VOIDED','RELEASED'])assert.equal(paymentState({customerPaymentStatus:status}),'released');
 assert.equal(paymentState({status:'CANCELLED',customerPaymentStatus:'UNPAID'}),'orderCancelled');
 assert.equal(paymentState({customerPaymentStatus:'AUTHORIZED'}),'reserved');
});
test('retry creates a payment session for the existing order and local return URL',async()=>{
 let input;
 const client=createDinteroClient(async request=>{input=request.variables.input;assert.match(request.query,/createDinteroCheckoutSession/);return {createDinteroCheckoutSession:{success:true,orderId:'43',sessionId:'T123.abc',paymentUrl:'https://checkout.dintero.com/v1/view/T123.abc'}};});
 await client.session('43','https://gocatering.no');
 assert.deepEqual(input,{orderId:'43',returnUrl:'https://gocatering.no/orders/43?payment=dintero'});
});
test('backend failures and unsafe payment URLs never produce a usable checkout',async()=>{
 for(const result of [{success:false,message:'Not allowed'},{success:true,orderId:'43',sessionId:'a',paymentUrl:'https://evil.test'}])await assert.rejects(()=>createDinteroClient(async()=>({createDinteroCheckoutSession:result})).session('43','https://gocatering.no'));
});
test('status uses authenticated order query and rejects missing responses',async()=>{
 let variables;
 const client=createDinteroClient(async input=>{variables=input.variables;return {clientOrder:{id:'43',customerPaymentStatus:'PENDING'}};});
 assert.equal((await client.status('43')).customerPaymentStatus,'PENDING');assert.deepEqual(variables,{id:'43'});
 await assert.rejects(()=>createDinteroClient(async()=>({})).status('43'));
});

test('initial placement preserves literal backend placeholder and current local or production origin',()=>{
 for(const origin of ['http://localhost:5174','http://127.0.0.1:3000','https://gocatering.no']) {
  const payload={vendorId:'12',items:[{product:'45',quantity:15}],deliveryPostalCode:'0182'};
  const input=buildDinteroOrderInput(payload,origin);
  assert.equal(input.returnUrl,origin+'/orders/{orderId}?payment=dintero');
  assert.equal(input.paymentMethod,'DINTERO');assert.deepEqual(input.items,payload.items);
  assert.equal(input.deliveryPostalCode,'0182');assert.equal(payload.returnUrl,undefined);
 }
});
test('retry returns to the local testing origin and encodes order IDs',()=>{
 assert.equal(dinteroReturnUrl('http://localhost:5174','38'),'http://localhost:5174/orders/38?payment=dintero');
 assert.equal(dinteroReturnUrl('https://gocatering.no','ClientOrder:38'),'https://gocatering.no/orders/ClientOrder%3A38?payment=dintero');
});
test('rejected orders do not offer payment',()=>assert.equal(paymentState({status:'REJECTED',customerPaymentStatus:'UNPAID'}),'orderCancelled'));

test('reserved funds never become captured payments or an eligible payment retry',()=>{
 const state=paymentState({customerPaymentStatus:'AUTHORIZED'});
 assert.equal(state,'reserved');assert.notEqual(state,'paid');assert.equal(['pending','retry'].includes(state),false);
});

test('scheduled, invoice-approved and paused payments never trigger a payment retry',()=>{
 for(const status of ['SCHEDULED','TOKENIZED','AWAITING_SCHEDULED_AUTHORIZATION','INVOICE_APPROVED','CAPTURE_PAUSED','DISPUTED','REFUNDED'])assert.equal(['pending','retry','paid'].includes(paymentState({customerPaymentStatus:status})),false);
 assert.equal(paymentState({customerPaymentStatus:'CAPTURED'}),'paid');
});

test('session creation verifies the order, session ID and hosted link before use',async()=>{const good={success:true,orderId:'43',sessionId:'T123.abc',paymentUrl:'https://checkout.dintero.com/v1/view/T123.abc'};for(const patch of [{orderId:'44'},{sessionId:'bad'},{paymentUrl:'https://checkout.dintero.com/v1/view/T123.other'}])await assert.rejects(()=>createDinteroClient(async()=>({createDinteroCheckoutSession:{...good,...patch}})).session('43','https://gocatering.no'));assert.equal((await createDinteroClient(async()=>({createDinteroCheckoutSession:good})).session('43','https://gocatering.no')).sessionId,'T123.abc');});

test('structured provider errors are used when advertised without repeating payment mutation',async()=>{
 let mutations=0;
 const client=createDinteroClient(async ({query})=>{
  if(query.includes('StructuredSessionCapability')) return {paymentCapabilities:{supportsStructuredSessionErrors:true}};
  if(query.includes('CheckoutRestoreCapability')) return {paymentCapabilities:{supportsActiveCheckoutSessionRestore:false}};
  if(query.includes('PaymentSessionErrorFields')) return {__type:{fields:[{name:'errorCode'},{name:'supportReference'}]}};
  mutations++;
  assert.match(query,/errorCode supportReference/);
  return {createDinteroCheckoutSession:{success:false,errorCode:'PROVIDER_SESSION_REJECTED',supportReference:'corr-abc123'}};
 });
 await assert.rejects(client.session('43','https://gocatering.no'),error=>error.code==='PROVIDER_SESSION_REJECTED'&&error.supportReference==='corr-abc123');
 assert.equal(mutations,1);
});
test('hosted checkout preserves provider signed query exactly',()=>{
 const signed='https://checkout.dintero.com/v1/view/T123.abc?signature=A%2fb+%3D&nonce=1';
 assert.equal(checkoutPaymentUrl(signed),signed);
});

test('expiry advertised by the capability is selected and expired sessions are rejected',async()=>{let expired=false;const send=async({query})=>{if(query.includes('StructuredSessionCapability'))return {paymentCapabilities:{supportsStructuredSessionErrors:true}};if(query.includes('CheckoutRestoreCapability'))return {paymentCapabilities:{supportsActiveCheckoutSessionRestore:true}};assert.match(query,/sessionExpiresAt/);return {createDinteroCheckoutSession:{success:true,orderId:'43',sessionId:'T123.abc',paymentUrl:'https://checkout.dintero.com/v1/view/T123.abc?sig=abc',sessionExpiresAt:expired?'2020-01-01T00:00:00Z':'2099-01-01T00:00:00Z'}};};const client=createDinteroClient(send);assert.equal((await client.session('43','https://gocatering.no')).sessionExpiresAt,'2099-01-01T00:00:00Z');expired=true;await assert.rejects(client.session('43','https://gocatering.no'),err=>err.code==='SESSION_EXPIRED');});
