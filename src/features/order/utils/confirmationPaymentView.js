export function confirmationPaymentView(order, {loading=false, orderCount=1}={}) {
 const status=String(order?.status||'').trim().toUpperCase().replaceAll('_',' ');
 const payment=String(order?.customerPaymentStatus||'').trim().toUpperCase();
 const cancelled=['CANCELLED','CANCELED','REJECTED'].includes(status);
 const awaiting=!cancelled&&(status==='PAYMENT PENDING'||['UNPAID','FAILED','AWAITING_PAYMENT'].includes(payment));
 const unverified=!order||loading||!payment||(payment==='PENDING'&&!awaiting&&!cancelled)||orderCount>1;
 return {cancelled,awaiting,unverified};
}
