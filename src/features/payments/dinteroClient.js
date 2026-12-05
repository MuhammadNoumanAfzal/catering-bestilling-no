import {sameEntityId} from '../order/api/modificationWorkflow.js';
import {validDinteroSessionId} from './checkoutModel.js';
export const CREATE_DINTERO_SESSION = `mutation CreateDinteroPaymentSession($input: CreateDinteroCheckoutSessionInput!) { createDinteroCheckoutSession(input:$input) { success message orderId sessionId paymentUrl } }`;
export const STRUCTURED_SESSION_CAPABILITY = `query StructuredSessionCapability { paymentCapabilities { apiVersion supportsStructuredSessionErrors } }`;
export const ORDER_PAYMENT_STATUS = `query ClientOrderPaymentStatus($id: ID!) { clientOrder(id:$id) { id status customerPaymentStatus paymentMethod dinteroTransactionId grandTotal } }`;
export function checkoutPaymentUrl(value) {
 if(typeof value!=="string" || value!==value.trim()) throw new Error("Invalid payment URL.");
 let url; try { url=new URL(value); } catch { throw new Error("Invalid payment URL."); }
 if (url.protocol!=="https:" || url.username || url.password || url.hostname!=="checkout.dintero.com" || url.port) throw new Error("Invalid payment URL.");
 return value;
}
export function dinteroReturnUrl(origin, orderId) {
 const base = new URL(origin).origin;
 // The backend substitutes this literal placeholder after creating the order.
 const target = orderId == null ? "{orderId}" : encodeURIComponent(String(orderId));
 return base + "/orders/" + target + "?payment=dintero";
}
export function buildDinteroOrderInput(payload, origin) {
 return {...payload, paymentMethod: "DINTERO", returnUrl: dinteroReturnUrl(origin)};
}
export function paymentState(order) {
 const status=String(order?.customerPaymentStatus || "").trim().toUpperCase();
 if (['PAID','CAPTURED'].includes(status)) return 'paid';
 if (status==='REFUNDED') return 'refunded';
 if (['SCHEDULED','TOKENIZED','AWAITING_SCHEDULED_AUTHORIZATION'].includes(status)) return 'scheduled';
 if (status==='INVOICE_APPROVED') return 'invoiceApproved';
 if (['CAPTURE_PAUSED','DISPUTED'].includes(status)) return 'disputed';
 if (["CANCELLED","CANCELED","REJECTED"].includes(String(order?.status).toUpperCase())) return "orderCancelled";
 if (status === "AUTHORIZED") return "reserved";
 if (["CANCELLED","CANCELED","VOIDED","RELEASED"].includes(status)) return "released";
 if (status === "FAILED") return "retry";
 if (["PENDING","UNPAID","AWAITING_PAYMENT","PARTIALLY_PAID"].includes(status)) return "pending";
 return "unknown";
}
export function createDinteroClient(request) {
 return {
  async status(id) {
   const data=await request({query:ORDER_PAYMENT_STATUS,variables:{id:String(id)}});
   if (!data?.clientOrder?.id || !data.clientOrder.customerPaymentStatus) throw new Error("Payment status unavailable.");
   return data.clientOrder;
  },
  async session(orderId,origin) {
   const returnUrl=dinteroReturnUrl(origin,orderId);
   let query=CREATE_DINTERO_SESSION;
   try {
    const capabilities=await request({query:STRUCTURED_SESSION_CAPABILITY});
    if(capabilities?.paymentCapabilities?.supportsStructuredSessionErrors===true) query=query.replace('success message orderId','success message errorCode supportReference orderId');
   } catch { /* Older deployments do not advertise structured errors. */ }
   if(!query.includes('errorCode')) try {
    const schema=await request({query:'query PaymentSessionErrorFields { __type(name:"CreateDinteroCheckoutSession") { fields { name } } }'});
    const fields=new Set(schema?.__type?.fields?.map(field=>field.name)||[]);
    if(!query.includes('errorCode')&&fields.has('errorCode')&&fields.has('supportReference')) query=query.replace('success message orderId','success message errorCode supportReference orderId');
   } catch { /* Older servers or disabled introspection retain the original operation. */ }
   try {const capability=await request({query:'query CheckoutRestoreCapability { paymentCapabilities { apiVersion supportsActiveCheckoutSessionRestore } }'});if(capability?.paymentCapabilities?.supportsActiveCheckoutSessionRestore===true) query=query.replace('success message','success message sessionExpiresAt');} catch { /* Expiry field is optional on older servers. */ }
   const data=await request({query,variables:{input:{orderId:String(orderId),returnUrl}}});
   const result=data?.createDinteroCheckoutSession;
   if (!result?.success) { const error=new Error('The payment service did not create a session.'); error.code=/^[A-Z0-9_]{1,60}$/.test(result?.errorCode||'')?result.errorCode:'SESSION_REJECTED'; if(typeof result?.message==='string' && result.message.trim().length<=300 && !/https?:|[\r\n]/i.test(result.message))error.safeMessage=result.message.trim(); if(/^corr-[a-z0-9-]{1,80}$/i.test(result?.supportReference||''))error.supportReference=result.supportReference; throw error; }
   if (!sameEntityId(result.orderId,orderId,'ClientOrderType') || !validDinteroSessionId(result.sessionId)) {const error=new Error('Payment session could not be verified.');error.code='SESSION_ID_MISMATCH';throw error;}
   const paymentUrl=checkoutPaymentUrl(result.paymentUrl);
   const path=new URL(paymentUrl).pathname.split('/').filter(Boolean);
   if(decodeURIComponent(path[path.length-1]||'')!==result.sessionId) {const error=new Error('Payment session link could not be verified.');error.code='SESSION_URL_MISMATCH';throw error;}
   if(result.sessionExpiresAt!=null && (!Number.isFinite(Date.parse(result.sessionExpiresAt)) || Date.parse(result.sessionExpiresAt)<=Date.now())) {const error=new Error('Payment session expired.');error.code='SESSION_EXPIRED';throw error;}
   return {...result,paymentUrl};
  }
 };
}
