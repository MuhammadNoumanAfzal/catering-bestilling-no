export const MODIFICATION_PRICING_CONTEXT = `query ModificationPricingContext($id: ID!) {
 clientOrder(id:$id) { id status customerType customerPaymentStatus grandTotal currency personCount invoiceRevision canModify modificationCutoff modificationIneligibilityReason
 pricing {subtotal taxAmount deliveryFee addOnsTotal tipAmount grandTotal}
 vendor {id name slug}
 items {id productName quantity personCount addOnType selectedOptions specialInstructions product {id minimumGuests} selectedAddons {name quantity}}
 }
}`;
export function minimumModificationGuests(items) {
 const orderItems = Array.isArray(items) ? items : [];
 const sharedItems = orderItems.filter(item => item.addOnType !== 'INDEPENDENT');
 const relevantItems = sharedItems.length ? sharedItems : orderItems;
 return Math.max(1, ...relevantItems.map(item => Number(item.product?.minimumGuests) || 1));
}
export function buildModificationEstimateInput(order, form) {
 if (!order?.vendor?.id || !Array.isArray(order.items) || !order.items.length) return null;
 const personCount=Number(form.personCount);
 if(!Number.isInteger(personCount) || personCount<1 || !form.date || !form.time || !form.address?.trim() || !/^\d{4}$/.test(form.postalCode?.trim()||"")) return null;
 const items=order.items.map(item=>{
  const quantity=Number(item.quantity);
  if(!item.product?.id || !Number.isInteger(quantity) || quantity<1) throw new Error("Order item pricing details unavailable.");
  if(item.addOnType==="INDEPENDENT" && (!Number.isInteger(Number(item.personCount)) || Number(item.personCount)<1)) throw new Error("Independent product guest count unavailable.");
  return {productId:item.product.id,quantity,
   ...(item.addOnType==="INDEPENDENT" ? {personCount:item.personCount}:{}),
   ...(item.selectedOptions ? {selectedOptions:item.selectedOptions}:{}),
   ...(item.specialInstructions ? {specialInstructions:item.specialInstructions}:{}),
   selectedAddons:(item.selectedAddons||[]).map(addon=>({name:addon.name,quantity:addon.quantity}))};
 });
 return {vendorId:order.vendor.id,customerType:order.customerType,eventDate:form.date,eventTime:form.time,personCount,
 deliveryAddress:form.address.trim(),deliveryPostalCode:form.postalCode.trim(),deliveryCity:form.city?.trim()||"",
 tipAmount:order.pricing?.tipAmount ?? "0",items};
}
export function modificationAmounts(currentTotal, preview) {
 const current=currentTotal==null ? null : Number(currentTotal);
 const proposed=preview?.pricing?.grandTotal==null ? null : Number(preview.pricing.grandTotal);
 return {current:Number.isFinite(current)?current:null,proposed:Number.isFinite(proposed)?proposed:null,
 delta:Number.isFinite(current)&&Number.isFinite(proposed)?Math.round((proposed-current)*100)/100:null};
}
export function notifyOrderChanged(orderId) {
 window.dispatchEvent(new CustomEvent("gocatering-order-updated",{detail:{orderId:String(orderId)}}));
}

export const ORDER_MODIFICATION_PREVIEW = `query OrderModificationPreview($orderId:ID!,$input:OrderModificationPreviewInput) {
 orderModificationPreview(orderId:$orderId,input:$input) {orderId currency currentTotal proposedTotal delta invoiceRevision expectedInvoiceRevision modificationCutoff cutoffDeadlinePassed isEligible eligibilityReason paymentAdjustmentState requiresCustomerReauthorization}
}`;
export const ORDER_MODIFICATION_PREVIEW_BREAKDOWN = ORDER_MODIFICATION_PREVIEW.replace('requiresCustomerReauthorization}', 'requiresCustomerReauthorization currentPersonCount proposedPersonCount currentSubtotal proposedSubtotal currentTax proposedTax currentDeliveryFee proposedDeliveryFee currentTip proposedTip guestCountAffectsPrice pricingExplanation items { orderItemId productId productName pricingType scalesWithGuestCount unitPrice quantity currentPersonCount proposedPersonCount currentLineTotal proposedLineTotal }}');
// Both operations are read-only. Fall back only if the server rejects an unknown field.
export async function fetchModificationPreview(send, variables) {
 try {return await send({query:ORDER_MODIFICATION_PREVIEW_BREAKDOWN,variables});}
 catch(error){if(!/cannot query field/i.test(String(error?.message||'')))throw error;return send({query:ORDER_MODIFICATION_PREVIEW,variables});}
}
export function buildOrderModificationPreviewInput(order, form) {
 const personCount=Number(form.personCount);
 if(!order?.id || !Number.isInteger(personCount) || personCount<1 || !/^\d{4}$/.test(form.postalCode?.trim()||"") || !form.address?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(form.date||'') || !/^\d{2}:\d{2}(:\d{2})?$/.test(form.time||'') || !form.city?.trim()) return null;
 const base = {personCount,deliveryPostalCode:form.postalCode.trim(),deliveryAddress:form.address.trim(),deliverySuite:String(form.addressLine2||'').trim(),deliveryCity:form.city.trim(),eventDate:form.date,eventTime:form.time};
 if (Array.isArray(form.items) && form.items.length > 0) {
  base.items = form.items;
 }
 return base;
}
export function orderModificationAmounts(preview, fallback) {
 const number=value=>value==null || value==="" || !Number.isFinite(Number(value))?null:Number(value);
 const current=number(preview?.currentTotal ?? fallback), proposed=number(preview?.proposedTotal), delta=number(preview?.delta);
 const valid=current!==null && current>=0 && proposed!==null && proposed>=0 && delta!==null && Math.abs((proposed-current)-delta)<=0.02;
 return {current:current!==null && current>=0?current:null,proposed:valid?proposed:null,delta:valid?delta:null};
}

// An estimate must belong to the current authoritative order revision and total.
export function previewMatchesOrder(preview, order) {
 if(!preview || !order || !Number.isSafeInteger(order.invoiceRevision) || !Number.isSafeInteger(preview.expectedInvoiceRevision) || order.invoiceRevision!==preview.expectedInvoiceRevision)return false;
 const current=Number(preview.currentTotal),total=Number(order.grandTotal);
 return preview.currentTotal!=null && order.grandTotal!=null && Number.isFinite(current) && Number.isFinite(total) && Math.abs(current-total)<=0.01;
}

export function guestCountUnchangedTotalWarning(order, input, amounts) {
 const oldCount=Number(order?.personCount),newCount=Number(input?.personCount);
 return Number.isInteger(oldCount)&&oldCount>0&&Number.isInteger(newCount)&&newCount>0&&oldCount!==newCount&&amounts?.current!=null&&amounts?.proposed!=null&&Math.abs(amounts.proposed-amounts.current)<0.01;
}
