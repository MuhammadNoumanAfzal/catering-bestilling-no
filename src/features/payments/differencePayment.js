import {sameEntityId} from '../order/api/modificationWorkflow.js';
import {checkoutPaymentUrl,STRUCTURED_SESSION_CAPABILITY} from './dinteroClient.js';
import {validDinteroSessionId} from './checkoutModel.js';
export const DIFFERENCE_ORDER_QUERY=`query DifferencePaymentOrder($id:ID!){clientOrder(id:$id){id status invoiceRevision grandTotal currency vendor{name} modificationRequests{id status oldTotal newTotal priceDelta outstandingGap appliedAt paymentExpiresAt paymentAdjustmentState requiresCustomerReauthorization}}}`;
export const CREATE_DIFFERENCE_SESSION=`mutation CreateDifferencePayment($input:CreateDinteroDifferencePaymentSessionInput!){createDinteroDifferencePaymentSession(input:$input){success message orderId adjustmentId sessionId paymentUrl differenceAmount}}`;
function ore(value){const s=String(value??'');if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const amount=Math.round(Number(s)*100);return Number.isSafeInteger(amount)?amount:null;}
export function differencePaymentReview(order,orderId,adjustmentId){
 if(!order?.id||!sameEntityId(order.id,orderId,'ClientOrderType')||order.currency!=='NOK'||!adjustmentId)throw new Error('Payment details unavailable.');
 const request=order.modificationRequests?.find(row=>sameEntityId(row.id,adjustmentId,'OrderModificationRequestType'));
 if(!request)throw new Error('This change request is unavailable.');
 const rawDelta=String(request.priceDelta??'');const unsignedDelta=ore(rawDelta.replace(/^-/,''));const delta=unsignedDelta===null?null:(rawDelta.startsWith('-')?-unsignedDelta:unsignedDelta),old=ore(request.oldTotal),next=ore(request.newTotal);
 if(delta===null||old===null||next===null||Math.abs(next-old-delta)>1)throw new Error('The payment difference could not be verified.');
 const settled=request.paymentAdjustmentState==='SETTLED';
 if(settled && (String(request.status).toUpperCase()!=='APPROVED' || !request.appliedAt || ore(order.grandTotal)!==next))throw new Error('Payment is processing. Refresh the order to verify the applied changes.');
 const gap=ore(request.outstandingGap);
 if(!settled&&(gap===null||gap<=0||gap>next))throw new Error('The outstanding payment amount could not be verified.');
 if(!settled&&request.paymentExpiresAt&&(!Number.isFinite(Date.parse(request.paymentExpiresAt))||Date.parse(request.paymentExpiresAt)<=Date.now()))throw new Error('This payment request has expired. Return to the order.');
 const payable=!['CANCELLED','CANCELED','REFUNDED','DELIVERED'].includes(String(order.status).toUpperCase()) && ['APPROVED','ACCEPTED','AWAITING_PAYMENT','PAYMENT_PENDING'].includes(String(request.status).toUpperCase()) && request.requiresCustomerReauthorization===true && request.paymentAdjustmentState==='AWAITING_REAUTHORIZATION';
 if(!settled&&!payable)throw new Error('This change is not available for payment. Refresh the order or contact support.');
 return {order,request,amount:settled?0:gap/100,settled};
}
export function validateDifferenceSession(result,review){
 if(result?.success!==true||!sameEntityId(result.orderId,review.order.id,'ClientOrderType')||!sameEntityId(result.adjustmentId,review.request.id,'OrderModificationRequestType')||ore(result.differenceAmount)!==ore(review.amount)||!validDinteroSessionId(result.sessionId))throw new Error('The payment session could not be verified. Return to the order before retrying.');
 if(result.sessionExpiresAt!=null && (!Number.isFinite(Date.parse(result.sessionExpiresAt)) || Date.parse(result.sessionExpiresAt)<=Date.now()))throw new Error('The payment session has expired. Refresh before retrying.');
 const url=checkoutPaymentUrl(result.paymentUrl);
 const path=new URL(url).pathname.split('/').filter(Boolean);
 if(decodeURIComponent(path[path.length-1]||'')!==result.sessionId)throw new Error('The payment session link does not match.');
 return url;
}
export async function loadDifferenceReview(send,orderId,adjustmentId){const data=await send({query:DIFFERENCE_ORDER_QUERY,variables:{id:orderId}});return differencePaymentReview(data?.clientOrder,orderId,adjustmentId);}
export async function createDifferencePayment(send,review,origin){
 const fresh=await loadDifferenceReview(send,review.order.id,review.request.id);
 if(fresh.settled)throw new Error('This payment has already been completed. Refresh the order.');
 if(fresh.order.invoiceRevision!==review.order.invoiceRevision||fresh.amount!==review.amount)throw new Error('The order changed. Refresh and review the new amount before paying.');
 const base=new URL(origin);if(base.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(base.hostname))throw new Error('Secure payment origin required.');
 const returnUrl=base.origin+'/orders/'+encodeURIComponent(review.order.id)+'?payment=dintero-diff';
 let query=CREATE_DIFFERENCE_SESSION;
 try {const capabilities=await send({query:STRUCTURED_SESSION_CAPABILITY});if(capabilities?.paymentCapabilities?.supportsStructuredSessionErrors===true)query=query.replace('success message orderId','success message errorCode supportReference orderId');} catch { /* Keep the legacy operation on older servers. */ }
 try {const schema=await send({query:'query DifferenceSessionExpiryFields { __type(name:"CreateDinteroDifferencePaymentSession") { fields { name } } }'});if(schema?.__type?.fields?.some(field=>field.name==='sessionExpiresAt'))query=query.replace('success message','success message sessionExpiresAt');} catch { /* Older servers or disabled introspection omit the optional expiry. */ }
 const data=await send({query,variables:{input:{orderId:String(review.order.id),adjustmentId:String(review.request.id),returnUrl}}});
 const result=data?.createDinteroDifferencePaymentSession;
 if(result?.success===false){const error=new Error('The payment session could not be started.');error.code=/^[A-Z0-9_]{1,60}$/.test(result.errorCode||'')?result.errorCode:'SESSION_REJECTED';if(typeof result.message==='string' && result.message.trim().length<=300 && !/https?:|[\r\n]/i.test(result.message))error.safeMessage=result.message.trim();if(/^corr-[a-z0-9-]{1,80}$/i.test(result.supportReference||''))error.supportReference=result.supportReference;throw error;}
 return validateDifferenceSession(result,fresh);
}
