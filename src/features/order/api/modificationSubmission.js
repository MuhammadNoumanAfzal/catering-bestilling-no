export function modificationSubmissionInput(input) {
 if(!input?.orderId || !Number.isSafeInteger(input.expectedInvoiceRevision) || input.expectedInvoiceRevision<0 || !input.idempotencyKey) throw new Error('Refresh the order pricing before submitting changes.');
 const personCount=Number(input.personCount);
 if(!Number.isSafeInteger(personCount)||personCount<1)throw new Error('A positive whole guest count is required.');
 const payload = {orderId:input.orderId,deliveryAddress:String(input.address??'').trim(),deliverySuite:String(input.addressLine2??'').trim(),deliveryCity:String(input.city??'').trim(),deliveryPostalCode:String(input.postalCode??'').trim(),eventDate:input.date||null,eventTime:input.time||null,personCount,orderNotes:String(input.additionalDetails??'').trim(),expectedInvoiceRevision:input.expectedInvoiceRevision,idempotencyKey:input.idempotencyKey};
 if (Array.isArray(input.items) && input.items.length > 0) {
  payload.items = input.items;
 }
 return payload;
}

export function modificationSubmissionGuard(revision,key) {if(!Number.isSafeInteger(revision)||revision<0||!key)throw new Error('Refresh the order before reviewing these changes.');}
export function modificationRetryKey(attempts,values) {const fingerprint=JSON.stringify(values);if(!attempts.has(fingerprint))attempts.set(fingerprint,crypto.randomUUID());return attempts.get(fingerprint);}
