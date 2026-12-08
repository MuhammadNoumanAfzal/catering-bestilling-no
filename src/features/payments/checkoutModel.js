import { checkoutPaymentUrl, paymentState } from './dinteroClient.js';
import { sameEntityId } from '../order/api/modificationWorkflow.js';
export const PAYMENT_CHECKOUT_QUERY = `query BrandedPaymentOrder($id: ID!) {
 clientOrder(id:$id) { id invoiceNumber status customerPaymentStatus dinteroSessionId grandTotal dueAmount currency eventDate eventTime deliveryAddress deliveryCity deliveryPostalCode
 vendor { name logoUrl }
 items { id productName quantity personCount addOnType lineTotal }
 pricing { subtotal taxAmount deliveryFee addOnsTotal tipAmount grandTotal amountPaid amountDue pricesIncludeVat }
 }
}`;
export function paymentPagePath(orderId) { return "/payment/"+encodeURIComponent(String(orderId)); }
export function validDinteroSessionId(value) { return typeof value === "string" && /^[TP][0-9]+\.[A-Za-z0-9_-]+$/.test(value); }
export function normalizePaymentOrder(value) {
 if(!value?.id || value.grandTotal == null || !Number.isFinite(Number(value.grandTotal)) || Number(value.grandTotal)<0) throw new Error("Order unavailable.");
 return {...value, items:Array.isArray(value.items)?value.items:[], sessionId:validDinteroSessionId(value.dinteroSessionId)?value.dinteroSessionId:null};
}

// Session restoration is read-only; never manufacture a provider URL or initiate a payment.
export async function loadRestoredCheckout(send, order, orderId, now=Date.now()) {
 if (!['pending','retry'].includes(paymentState(order)) || !validDinteroSessionId(order?.sessionId)) return null;
 try {
  let supported=false;
  try {const capability=await send({query:'query CheckoutRestoreCapability { paymentCapabilities { apiVersion supportsActiveCheckoutSessionRestore } }'});supported=capability?.paymentCapabilities?.supportsActiveCheckoutSessionRestore===true;} catch { /* Older server: try schema discovery below. */ }
  if(!supported){const schema=await send({query:'query CheckoutRestoreFields { __type(name:"ClientOrderType") { fields { name } } }'});const fields=new Set(schema?.__type?.fields?.map(field=>field.name)||[]);supported=fields.has('activeCheckoutSessionUrl')&&fields.has('activeCheckoutSessionExpiresAt');}
  if(!supported)return null;
  const data=await send({query:'query ActiveCheckoutSession($id:ID!) { clientOrder(id:$id) { id status customerPaymentStatus dinteroSessionId activeCheckoutSessionUrl activeCheckoutSessionExpiresAt } }',variables:{id:String(orderId)}});
  const current=data?.clientOrder;
  if(!current||!sameEntityId(current.id,orderId,'ClientOrderType')||!['pending','retry'].includes(paymentState(current))||current.dinteroSessionId!==order.sessionId)return null;
  const expires=Date.parse(current.activeCheckoutSessionExpiresAt);
  if(!Number.isFinite(expires)||expires<=now)return null;
  const url=checkoutPaymentUrl(current.activeCheckoutSessionUrl);
  const path=new URL(url).pathname.split('/').filter(Boolean);
  if(decodeURIComponent(path[path.length-1]||'')!==order.sessionId)return null;
  return {sessionId:order.sessionId,paymentUrl:url,expiresAt:current.activeCheckoutSessionExpiresAt};
 } catch {return null;}
}
