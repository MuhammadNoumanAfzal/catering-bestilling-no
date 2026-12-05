import {checkoutPaymentUrl} from '../../payments/dinteroClient.js';
import {safeInternalPath} from '../../../utils/safeInternalPath.js';
export function modificationPaymentLink(value,origin='https://gocatering.no') {
 const internal=safeInternalPath(value,origin);
 if(internal){const url=new URL(internal,origin);if(/^\/orders\/[^/]+\/pay-difference$/.test(url.pathname)&&url.searchParams.get('adjustmentId'))return url.pathname+'?adjustmentId='+encodeURIComponent(url.searchParams.get('adjustmentId'));return null;}
 try{return checkoutPaymentUrl(value);}catch{return null;}
}
