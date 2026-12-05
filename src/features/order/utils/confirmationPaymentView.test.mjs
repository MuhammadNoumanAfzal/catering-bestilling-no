import test from 'node:test';import assert from 'node:assert/strict';import {confirmationPaymentView} from './confirmationPaymentView.js';
test('pending, cancelled and unknown payment states never imply confirmation',()=>{
 assert.equal(confirmationPaymentView({status:'Payment Pending',customerPaymentStatus:'PENDING'}).awaiting,true);
 assert.equal(confirmationPaymentView({status:'Cancelled',customerPaymentStatus:'PENDING'}).cancelled,true);
 assert.equal(confirmationPaymentView({status:'Placed',customerPaymentStatus:'PENDING'}).unverified,true);
 assert.equal(confirmationPaymentView(null).unverified,true);
 assert.equal(confirmationPaymentView({status:'Placed',customerPaymentStatus:'AUTHORIZED'}).unverified,false);
 assert.equal(confirmationPaymentView({status:'Placed',customerPaymentStatus:'AUTHORIZED'},{orderCount:2}).unverified,true);
});
