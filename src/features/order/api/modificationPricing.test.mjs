import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModificationEstimateInput,modificationAmounts} from './modificationPricing.js';
const form={date:'2026-12-20',time:'12:00',personCount:12,address:'Street 1',city:'Oslo',postalCode:'0182'};
const order={vendor:{id:'12'},customerType:'Private',pricing:{tipAmount:'20'},items:[{product:{id:'menu'},quantity:1,selectedOptions:{size:'large'},selectedAddons:[{name:'Bread',quantity:2,price:999}]},{product:{id:'single'},quantity:2,addOnType:'INDEPENDENT',personCount:7}]};
test('server preview receives new menu guests but keeps independent guests, quantities and add-ons',()=>{
 const input=buildModificationEstimateInput(order,form);
 assert.equal(input.personCount,12);assert.equal(input.items[0].quantity,1);assert.equal(input.items[0].personCount,undefined);
 assert.equal(input.items[1].personCount,7);assert.equal(input.items[1].quantity,2);
 assert.deepEqual(input.items[0].selectedAddons,[{name:'Bread',quantity:2}]);
 assert.equal(input.deliveryPostalCode,'0182');assert.equal(input.tipAmount,'20');
});
test('incomplete details cannot produce a fabricated estimate',()=>{
 assert.equal(buildModificationEstimateInput(null,form),null);
 assert.equal(buildModificationEstimateInput(order,{...form,personCount:0}),null);
 assert.equal(buildModificationEstimateInput(order,{...form,postalCode:'1'}),null);
 assert.throws(()=>buildModificationEstimateInput({...order,items:[{quantity:1}]},form));
});
test('server totals compare safely and missing totals stay unavailable',()=>{
 assert.deepEqual(modificationAmounts('3800.00',{pricing:{grandTotal:'4560'}}),{current:3800,proposed:4560,delta:760});
 assert.deepEqual(modificationAmounts(null,null),{current:null,proposed:null,delta:null});
 assert.equal(modificationAmounts('bad',{pricing:{grandTotal:'0'}}).current,null);
 assert.equal(modificationAmounts('100',{pricing:{grandTotal:'80'}}).delta,-20);
});

import {buildOrderModificationPreviewInput,orderModificationAmounts,previewMatchesOrder,guestCountUnchangedTotalWarning,fetchModificationPreview} from './modificationPricing.js';
test('order-specific preview includes full delivery context and preserves stored items/tip',()=>{
 assert.deepEqual(buildOrderModificationPreviewInput({id:'42'},form),{personCount:12,deliveryPostalCode:'0182',deliveryAddress:'Street 1',deliverySuite:'',deliveryCity:'Oslo',eventDate:'2026-12-20',eventTime:'12:00'});
 assert.equal(buildOrderModificationPreviewInput({},form),null);
});
test('order-specific preview uses server delta and keeps missing totals unavailable',()=>{
 assert.deepEqual(orderModificationAmounts({currentTotal:'100',proposedTotal:'120',delta:'20'},90),{current:100,proposed:120,delta:20});
 assert.deepEqual(orderModificationAmounts(null,'90'),{current:90,proposed:null,delta:null});
});

test('invalid or inconsistent modification totals cannot be submitted as a valid estimate',()=>{
 for(const preview of [{currentTotal:'4000',proposedTotal:'-100',delta:'-4100'},{currentTotal:'4000',proposedTotal:'6000',delta:'0'},{currentTotal:'4000',proposedTotal:'6000'},{currentTotal:'NaN',proposedTotal:'6000',delta:'2000'}]) assert.equal(orderModificationAmounts(preview).proposed,null);
 assert.deepEqual(orderModificationAmounts({currentTotal:'4000',proposedTotal:'3000',delta:'-1000'}),{current:4000,proposed:3000,delta:-1000});
});

test('missing date/time/city cannot reuse a guest-only estimate',()=>{
 for(const patch of [{date:''},{time:''},{city:''},{date:'bad'},{time:'bad'}])assert.equal(buildOrderModificationPreviewInput({id:'42'},{...form,...patch}),null);
 assert.equal(buildOrderModificationPreviewInput({id:'42'},{...form,addressLine2:'Floor 2'}).deliverySuite,'Floor 2');
});

test('preview must match the loaded order total and invoice revision',()=>{
 const order={invoiceRevision:3,grandTotal:'500.00'};
 assert.equal(previewMatchesOrder({currentTotal:'500',expectedInvoiceRevision:3},order),true);
 for(const preview of [{currentTotal:'500',expectedInvoiceRevision:2},{currentTotal:'400',expectedInvoiceRevision:3},{currentTotal:null,expectedInvoiceRevision:3}])assert.equal(previewMatchesOrder(preview,order),false);
});

test('an unchanged server total after changing guests is flagged without inventing a replacement price',()=>{
 assert.equal(guestCountUnchangedTotalWarning({personCount:10},{personCount:19},{current:500,proposed:500}),true);
 assert.equal(guestCountUnchangedTotalWarning({personCount:10},{personCount:10},{current:500,proposed:500}),false);
 assert.equal(guestCountUnchangedTotalWarning({personCount:10},{personCount:19},{current:500,proposed:950}),false);
 assert.equal(guestCountUnchangedTotalWarning({personCount:10},{personCount:19},{current:500,proposed:null}),false);
});

test('extended preview falls back only on schema validation errors',async()=>{
 let calls=[];const values={orderId:'59',input:{personCount:19}};
 const result=await fetchModificationPreview(async request=>{calls.push(request);if(calls.length===1)throw Error('Cannot query field pricingExplanation');return {orderModificationPreview:{proposedTotal:'950'}};},values);
 assert.equal(result.orderModificationPreview.proposedTotal,'950');assert.equal(calls.length,2);assert.match(calls[0].query,/scalesWithGuestCount/);assert.equal(calls[1].variables.input.personCount,19);
 calls=[];await assert.rejects(fetchModificationPreview(async request=>{calls.push(request);throw Error('Network unavailable');},values));assert.equal(calls.length,1);
});
