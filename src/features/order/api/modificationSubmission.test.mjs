import test from 'node:test';import assert from 'node:assert/strict';
import {modificationSubmissionInput} from './modificationSubmission.js';
const input={orderId:'50',expectedInvoiceRevision:2,idempotencyKey:'same-retry-key',personCount:30,date:'2026-12-06',time:'11:15',address:' Street 1 ',addressLine2:'Floor 2',city:'Oslo',postalCode:'0001',additionalDetails:'Test'};
test('revision and idempotency are sent unchanged with full proposed delivery context',()=>{
 const value=modificationSubmissionInput(input);assert.equal(value.expectedInvoiceRevision,2);assert.equal(value.idempotencyKey,'same-retry-key');assert.equal(value.personCount,30);assert.equal(value.deliveryPostalCode,'0001');assert.equal(value.deliverySuite,'Floor 2');assert.equal(value.eventDate,'2026-12-06');assert.equal(value.deliveryAddress,'Street 1');assert.deepEqual(value,modificationSubmissionInput(input));
});
test('unsafe guest counts and missing/stale revision metadata fail before a write',()=>{
 for(const patch of [{expectedInvoiceRevision:null},{expectedInvoiceRevision:undefined},{expectedInvoiceRevision:-1},{idempotencyKey:''},{personCount:0},{personCount:1.5}])assert.throws(()=>modificationSubmissionInput({...input,...patch}));
});
import {modificationSubmissionGuard,modificationRetryKey} from './modificationSubmission.js';
test('approval and rejection retries preserve keys for the exact revision and payload',()=>{
 const attempts=new Map();const values={action:'approve',adjustmentId:'a',revision:2};
 const key=modificationRetryKey(attempts,values);assert.equal(modificationRetryKey(attempts,values),key);assert.notEqual(modificationRetryKey(attempts,{...values,revision:3}),key);assert.notEqual(modificationRetryKey(attempts,{...values,action:'reject'}),key);
 assert.throws(()=>modificationSubmissionGuard(undefined,key));assert.doesNotThrow(()=>modificationSubmissionGuard(2,key));
});
