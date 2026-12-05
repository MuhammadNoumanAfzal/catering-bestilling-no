import test from 'node:test';import assert from 'node:assert/strict';
import {paymentCapabilities,preparePaymentPreferences,validatePaymentPreferences,safeCardMetadata} from './paymentLifecycle.js';
const options={policyVersion:'v1',supportedMethods:['CARD','VIPPS','INVOICE'],canKeepCard:true};
test('legacy schema keeps normal checkout and never sends unsupported preferences',async()=>{
 let calls=0;const send=async()=>{calls++;return {};};assert.equal((await paymentCapabilities(send)).options,false);
 assert.equal(await preparePaymentPreferences(send,{vendorId:'v'},{},'private'),null);assert.equal(calls,3);
 for(const form of [{paymentChoice:'INVOICE'},{keepCard:true}])await assert.rejects(()=>preparePaymentPreferences(send,{vendorId:'v'},form,'corporate'));
});
test('card retention is explicit opt-in and forbidden for unsupported methods',()=>{
 assert.deepEqual(validatePaymentPreferences({paymentChoice:'CARD'},options,'private'),{method:'CARD',keepCard:false,policyVersion:'v1'});
 assert.equal(validatePaymentPreferences({paymentChoice:'CARD',keepCard:true},options,'private').keepCard,true);
 for(const [form,available] of [[{paymentChoice:'VIPPS',keepCard:true},options],[{paymentChoice:'CARD',keepCard:true},{...options,canKeepCard:false}],[{paymentChoice:'AUTO'},options],[{paymentChoice:'INVOICE'},{...options,supportedMethods:['CARD']}]] )assert.throws(()=>validatePaymentPreferences(form,available,'private'));
});
test('invoice requires corporate identity and nine-digit organisation number',()=>{
 const form={paymentChoice:'INVOICE',companyName:'Test AS',organizationNumber:'123 456 789'};
 assert.equal(validatePaymentPreferences(form,options,'corporate').method,'INVOICE');
 assert.throws(()=>validatePaymentPreferences(form,options,'private'));
 for(const patch of [{companyName:''},{organizationNumber:'123'},{organizationNumber:'12345678x'}])assert.throws(()=>validatePaymentPreferences({...form,...patch},options,'corporate'));
});
test('card display strips tokens and rejects full PAN or untrusted metadata',()=>{
 assert.deepEqual(safeCardMetadata({brand:'Visa',last4:'0001',retainedByCustomer:true,token:'SECRET'}),{brand:'Visa',last4:'0001',retainedByCustomer:true});
 for(const card of [{brand:'Visa',last4:'4111111111111111'},{brand:'<script>',last4:'1234'},null])assert.equal(safeCardMetadata(card),null);
});
test('failed capability discovery cannot enable payment features and can recover',async()=>{
 const send=async()=>{throw new Error('offline');};assert.equal((await paymentCapabilities(send)).options,false);assert.equal((await paymentCapabilities(send)).lifecycle,false);
});

test('fresh options bind explicit consent to the reviewed vendor policy',async()=>{
 const fields=names=>names.split(' ').map(name=>({name}));
 const schema={place:{inputFields:fields('paymentPreferences')},preferences:{inputFields:fields('method keepCard policyVersion')},options:{fields:fields('policyVersion supportedMethods canKeepCard unavailableReason authorizationScheduledAt authorizationRequiredNow invoiceApprovalValidityMessage')},__schema:{queryType:{fields:fields('checkoutPaymentOptions')},mutationType:{fields:[]}}};
 let optionReads=0;const send=async input=>{if(input.query.includes('query VersionedPaymentCapabilities'))throw new Error('unsupported');if(input.query.includes('query PaymentCapabilities'))return schema;optionReads++;assert.deepEqual(input.variables.input,{vendorId:'v'});return {checkoutPaymentOptions:options};};
 const form={paymentChoice:'CARD',keepCard:false,paymentPolicyVersions:{v:'v1'}};
 assert.deepEqual(await preparePaymentPreferences(send,{vendorId:'v'},form,'private'),{method:'CARD',keepCard:false,policyVersion:'v1'});
 await assert.rejects(()=>preparePaymentPreferences(send,{vendorId:'v'},{...form,paymentPolicyVersions:{v:'old'}},'private'),/terms changed/);
 assert.equal(optionReads,2);
});

test('versioned capabilities work when introspection is disabled and token deletion is not claimed',async()=>{const send=async()=>({paymentCapabilities:{apiVersion:'2026-12-02.1',policyVersion:'v1',dinteroEnvironment:'TEST',supportsPaymentPreferences:true,supportsPaymentLifecycle:true,supportsComplaintFlow:true,supportsSavedCardDeletion:true,supportsProviderTokenDeletion:true}});const c=await paymentCapabilities(send);assert.equal(c.options,true);assert.equal(c.lifecycle,true);assert.equal(c.complaint,true);assert.equal(c.deleteCard,true);});

test('provider deletion remains disabled unless both server capability flags are true',async()=>{for(const patch of [{supportsSavedCardDeletion:false,supportsProviderTokenDeletion:true},{supportsSavedCardDeletion:true,supportsProviderTokenDeletion:false}]){const send=async()=>({paymentCapabilities:{apiVersion:'1',policyVersion:'1',...patch}});assert.equal((await paymentCapabilities(send)).deleteCard,false);}});
