import {useCallback,useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import Swal from 'sweetalert2';
import {graphqlRequest} from '../../../lib/api/graphqlClient';
import {withBaseOptions} from '../../../utils/alerts';
import {modificationPaymentLink} from '../api/modificationPaymentLink.js';
import {MODIFICATION_WORKFLOW_QUERY,WITHDRAW_MODIFICATION,canWithdrawModification,modificationPaymentAvailable} from '../api/modificationWorkflow.js';
import {modificationRetryKey} from '../api/modificationSubmission.js';
import {notifyOrderChanged} from '../api/modificationPricing.js';
import {dateTime} from '../../offers/offerFormat.js';

export default function ModificationSettlementNotice(props){
 return <SettlementContent key={String(props.orderId||'')} {...props}/>;
}
function SettlementContent({request:initialRequest,orderId}) {
 const {i18n}=useTranslation();const nb=/^(no|nb|nn)/i.test(i18n.resolvedLanguage||i18n.language);const text=(en,no)=>nb?no:en;
 const [cancellationReason,setCancellationReason]=useState('');const [order,setOrder]=useState(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [saved,setSaved]=useState('');
 const active=useRef(true),sequence=useRef(0),lock=useRef(false),attempts=useRef(new Map());
 const refresh=useCallback(async()=>{
  const seq=++sequence.current;
  try{const data=await graphqlRequest({query:MODIFICATION_WORKFLOW_QUERY,variables:{id:orderId}});if(!data?.clientOrder)throw new Error('Unavailable');if(active.current&&seq===sequence.current){setOrder(data.clientOrder);setError('');}}
  catch{if(active.current&&seq===sequence.current)setError('refresh');}
 },[orderId]);
 useEffect(()=>{let active=true;if(orderId)graphqlRequest({query:'query CancellationReason($id:ID!){clientOrder(id:$id){id status cancellationReason}}',variables:{id:orderId}}).then(data=>{if(active && ['CANCELLED','CANCELED'].includes(String(data?.clientOrder?.status||'').toUpperCase()))setCancellationReason(data.clientOrder.cancellationReason||'');}).catch(()=>{});return()=>{active=false;};},[orderId,order?.status]);
 useEffect(()=>{active.current=true;const initial=orderId?setTimeout(()=>void refresh(),0):null;const timer=orderId?setInterval(()=>{if(document.visibilityState==='visible'&&!lock.current)void refresh();},5000):null;return()=>{active.current=false;if(initial)clearTimeout(initial);if(timer)clearInterval(timer);};},[orderId,refresh]);
 const request=order?.pendingModificationRequest||order?.latestModificationRequest||initialRequest;
 const completedChange=request?.status==='APPROVED'&&request?.paymentAdjustmentState==='SETTLED'&&Boolean(request?.appliedAt);
 const orderActive=Boolean(order?.status)&&!['CANCELLED','CANCELED','REJECTED','DELIVERED'].includes(String(order.status).toUpperCase());
 const paymentReady=orderActive&&!error&&saved!==request?.id&&modificationPaymentAvailable(request);
 const url=paymentReady?modificationPaymentLink(request.customerReauthorizationUrl,window.location.origin):null;
 const money=value=>value!=null&&value!==''&&Number.isFinite(Number(value))?new Intl.NumberFormat(nb?'nb-NO':'en-GB',{style:'currency',currency:'NOK'}).format(Number(value)):text('Unavailable','Ikke tilgjengelig');
 async function withdraw(){
  if(lock.current||error||saved===request?.id||!canWithdrawModification(request,order?.invoiceRevision))return;
  lock.current=true;
  try{
   const confirmation=await Swal.fire(withBaseOptions({title:text('Withdraw this change request?','Trekk tilbake endringsforespørselen?'),text:text('Your current confirmed order remains in place.','Din gjeldende bekreftede ordre beholdes.'),icon:'question',showCancelButton:true,confirmButtonText:text('Withdraw request','Trekk tilbake'),cancelButtonText:text('Keep request','Behold forespørselen')}));
   if(!confirmation.isConfirmed||!active.current)return;
   setBusy(true);sequence.current++;
   const variables={requestId:request.id,reason:null,expectedInvoiceRevision:order.invoiceRevision,idempotencyKey:modificationRetryKey(attempts.current,{requestId:request.id,revision:order.invoiceRevision,action:'withdraw'})};
   const data=await graphqlRequest({query:WITHDRAW_MODIFICATION,variables});
   if(!data?.withdrawOrderModificationRequest?.success)throw new Error('Rejected');
   if(active.current){setSaved(request.id);setError('');notifyOrderChanged(orderId);await refresh();}
  }catch{if(active.current)setError('withdraw');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 const formatEnumStatus=value=>{
  const key=String(value||'').trim().toUpperCase();
  const map={
   PENDING:text('Pending','Venter'),
   PENDING_VENDOR_APPROVAL:text('Pending vendor approval','Venter på leverandør'),
   PENDING_CUSTOMER_APPROVAL:text('Pending customer approval','Venter på kunde'),
   AWAITING_PAYMENT:text('Awaiting payment','Venter på betaling'),
   APPROVED:text('Approved','Godkjent'),
   REJECTED:text('Rejected','Avslått'),
   EXPIRED:text('Expired','Utløpt'),
   CANCELLED:text('Cancelled','Kansellert'),
   CANCELED:text('Cancelled','Kansellert'),
   WITHDRAWN:text('Withdrawn','Trukket tilbake'),
   SETTLED:text('Settled','Betalt'),
   REFUNDED:text('Refunded','Refundert'),
   NONE:text('None','Ingen'),
  };
  return map[key]||String(value||'').replaceAll('_',' ');
 };
 const formatIneligibility=raw=>{
  const str=String(raw||'').trim();
  if(!nb && str==='Det foreligger allerede en ventende endringsforespørsel for denne bestillingen.')return 'There is already a pending change request for this order.';
  if(nb)return str.replace(/\bCancelled\b/g,'Kansellert').replace(/\bCanceled\b/g,'Kansellert').replace(/\bDelivered\b/g,'Levert');
  return str;
 };
 if(!order&&!request&&!error)return null;
 return <section data-modification-settlement className="mt-3 rounded-2xl border border-[#eee5dc] bg-white p-5 text-[#201b17] shadow-[0_4px_20px_rgba(49,32,19,0.035)]">
  <h3 className="text-[16px]! font-semibold tracking-tight">{text('Order and payment status','Ordre- og betalingsstatus')}</h3>
  {order&&<dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Held funds','Reservert beløp','authorizedAmount'],['Captured payment','Belastet beløp','capturedAmount'],['Refunded','Refundert','refundedAmount'],['Outstanding on current order','Utestående på gjeldende ordre','outstandingAmount']].map(([en,no,key])=><div key={key} className="min-w-0 rounded-xl bg-[#faf7f3] px-3 py-3"><dt className="text-xs leading-4 text-[#827468]">{text(en,no)}</dt><dd className="mt-1.5 text-sm font-semibold text-[#30251e]">{money(order[key])}</dd></div>)}</dl>}
  {cancellationReason&&['CANCELLED','CANCELED'].includes(String(order?.status||'').toUpperCase())&&<p role="status" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900">{text('Cancellation reason','\u00c5rsak til kansellering')}: {!nb && cancellationReason.trim() === 'Leverandøren svarte ikke innen svarfristen. Bestillingen ble kansellert automatisk.' ? 'The vendor did not respond before the deadline. The order was automatically canceled.' : cancellationReason}</p>}
  {error&&<p role="alert" className="mt-3 text-red-800">{error==='withdraw'?text('Withdrawal could not be confirmed. Refresh before retrying.','Tilbaketrekking kunne ikke bekreftes. Oppdater før du prøver igjen.'):text('Status could not be refreshed. Refresh before continuing.','Status kunne ikke oppdateres. Oppdater før du fortsetter.')} <button type="button" disabled={busy} onClick={refresh} className="underline">{text('Refresh','Oppdater')}</button></p>}
  {completedChange&&Number(request.outstandingGap)>0&&<p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{text('Your changes were applied, but the payment details need to be checked. Contact support.','Endringene er gjennomført, men betalingsopplysningene må kontrolleres. Kontakt kundestøtte.')}</p>}
  {saved&&saved===request?.id?<p role="status" className="mt-3 text-green-800">{text('Change request withdrawn. Your confirmed order remains unchanged.','Endringsforespørselen er trukket tilbake. Bekreftet ordre er uendret.')}</p>:request&&!completedChange&&<>
   <div role="status" className="mt-4 rounded-xl border border-[#eee5dc] bg-[#faf8f5] px-4 py-3"><p className="text-xs font-medium text-[#827468]">{text('Change request','Endringsforespørsel')}</p><p className="mt-1 text-sm font-semibold text-[#30251e]">{formatEnumStatus(request.status)}</p>{request.status==='REJECTED'&&request.rejectionReason&&<div className="mt-3 border-t border-[#e9e1d9] pt-3"><p className="text-xs font-medium text-[#827468]">{text('Reason from vendor','Begrunnelse fra leverandøren')}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-[#30251e]">{request.rejectionReason}</p></div>}</div>
   {request.status==='REJECTED'&&order?.status&&!['CANCELLED','CANCELED','REJECTED'].includes(String(order.status).toUpperCase())&&<p className="mt-3 text-sm text-[#786b60]">{text('The change was declined. Your current order remains unchanged.','Endringen ble avsl\u00e5tt. Din n\u00e5v\u00e6rende bestilling er uendret.')}</p>}
   {request.status!=='REJECTED'&&request.paymentAdjustmentState==='AWAITING_INITIAL_PAYMENT'&&<p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[14px]! text-amber-950">{text('Changes applied. Initial payment for the updated order is still required.','Endringene er gjennomf\u00f8rt. Den oppdaterte bestillingen m\u00e5 fortsatt betales.')}</p>}
   {request.status!=='REJECTED'&&request.paymentAdjustmentState&&request.paymentAdjustmentState!=='AWAITING_INITIAL_PAYMENT'&&<p className="mt-2 text-[14px]!">{text('Payment adjustment','Betalingsjustering')}: {formatEnumStatus(request.paymentAdjustmentState)}</p>}
   {['PENDING','PENDING_VENDOR_APPROVAL','PENDING_CUSTOMER_APPROVAL','AWAITING_PAYMENT'].includes(request.status)&&<p className="mt-2 text-[14px]!">{text('Your existing order remains in effect until this change is applied.','Din gjeldende ordre gjelder til endringen er gjennomført.')}</p>}
   {request.status!=='REJECTED'&&request.paymentAdjustmentState!=='AWAITING_INITIAL_PAYMENT'&&request.outstandingGap!=null&&<p className="mt-2 text-[14px]!">{text('Outstanding for proposed change','Utestående for foreslått endring')}: <strong>{money(request.outstandingGap)}</strong></p>}
   {request.status!=='REJECTED'&&request.paymentExpiresAt&&<p className="mt-2 text-[14px]!">{text('Payment deadline','Betalingsfrist')}: {dateTime(request.paymentExpiresAt,text,{showTimezone:false})}</p>}
   {request.status==='AWAITING_PAYMENT'&&<div role="status" className="mt-3 rounded-lg border border-[#efd7b4] bg-[#fff9ed] p-3 text-sm leading-5 text-[#694a24]"><p>{text('If Dintero says your payment is completed, please do not pay again. We are waiting for confirmation of the payment status.','Hvis Dintero viser at betalingen er fullført, må du ikke betale på nytt. Vi venter på bekreftelse av betalingsstatusen.')}</p><button type="button" disabled={busy} onClick={refresh} className="mt-2 font-semibold underline disabled:opacity-50">{text('Check payment status','Sjekk betalingsstatus')}</button><p className="mt-2">{text('If the status does not update, contact support before trying again.','Hvis statusen ikke oppdateres, kontakt kundestøtte før du prøver igjen.')}</p></div>}
   {paymentReady&&(url?<a href={url} className="mt-3 inline-flex rounded-lg bg-[#c65320] px-4 py-2 text-[14px]! font-semibold text-white">{text('Continue payment authorization','Fortsett betalingsgodkjenning')}</a>:<p className="mt-2">{text('Payment link unavailable. Contact support.','Betalingslenken er utilgjengelig. Kontakt kundestøtte.')}</p>)}
   {request.status==='AWAITING_PAYMENT'&&!modificationPaymentAvailable(request)&&<p className="mt-2 text-amber-900">{text('Payment is unavailable or its deadline has passed. Refresh or contact support.','Betaling er utilgjengelig eller fristen er utløpt. Oppdater eller kontakt kundestøtte.')}</p>}
   {['PENDING','PENDING_VENDOR_APPROVAL','PENDING_CUSTOMER_APPROVAL','AWAITING_PAYMENT'].includes(request.status)&&request.canWithdraw===false&&request.withdrawalIneligibilityReason&&<p className="mt-2 text-[14px]!">{request.withdrawalIneligibilityReason}</p>}
   {request.appliedAt&&<p className="mt-2 text-[14px]!">{text('Changes applied','Endringer gjennomført')}: {dateTime(request.appliedAt,text,{showTimezone:false})}</p>}
   {!error&&canWithdrawModification(request,order?.invoiceRevision)&&<button type="button" disabled={busy} onClick={withdraw} className="mt-3 block rounded-lg border border-[#b7491b] px-4 py-2 font-semibold text-[#b7491b] disabled:opacity-50">{busy?text('Saving…','Lagrer…'):text('Withdraw change request','Trekk tilbake endringsforespørsel')}</button>}
  </>}
  {order?.modificationCutoff&&<p className="mt-4 border-t border-[#f0ebe5] pt-3 text-[13px]! text-[#786b60]">{text('Modification deadline','Endringsfrist')}: {dateTime(order.modificationCutoff,text,{showTimezone:false})}</p>}
  {order?.canModify===false&&order.modificationIneligibilityReason&&<p role="status" className="mt-3 rounded-xl border border-[#f0dfc6] bg-[#fff9ee] px-3 py-2.5 text-[13px]! leading-5 text-[#83531f]">{formatIneligibility(order.modificationIneligibilityReason)}</p>}
 </section>;
}
