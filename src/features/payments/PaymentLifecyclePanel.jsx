import {useCallback,useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import Swal from 'sweetalert2';
import {graphqlRequest} from '../../lib/api/graphqlClient';
import {withBaseOptions} from '../../utils/alerts';
import {paymentCapabilities,ORDER_PAYMENT_LIFECYCLE,ORDER_PAYMENT_LIFECYCLE_WITH_DELETION,REPORT_PAYMENT_COMPLAINT,DELETE_SAVED_CARD,safeCardMetadata} from './paymentLifecycle.js';
import {checkoutPaymentUrl} from './dinteroClient.js';
import {dateTime} from '../offers/offerFormat.js';
import {timelineRows} from './paymentTimeline.js';
import {FiCalendar,FiChevronDown,FiShield} from 'react-icons/fi';
export default function PaymentLifecyclePanel(props){return <LifecycleContent key={String(props.orderId)} {...props}/>;}
function LifecycleContent({orderId,readOnly=false,compact=false,send=graphqlRequest}){
 const {i18n}=useTranslation();const language=i18n.resolvedLanguage||i18n.language||'en';const text=(en,no)=>/^(no|nb|nn)/i.test(language)?no:en;
 const [data,setData]=useState(null),[capabilities,setCapabilities]=useState(null),[error,setError]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(''),[actionError,setActionError]=useState('');
 const active=useRef(true),sequence=useRef(0),lock=useRef(false),keys=useRef(new Map());
 const refresh=useCallback(()=>{const seq=++sequence.current;return paymentCapabilities(send).then(async caps=>{if(active.current)setCapabilities(caps);if(!caps.lifecycle)return;const response=await send({query:caps.deleteCard?ORDER_PAYMENT_LIFECYCLE_WITH_DELETION:ORDER_PAYMENT_LIFECYCLE,variables:{id:orderId}});if(!response?.clientOrder?.paymentLifecycle)throw new Error('Unavailable');if(active.current&&seq===sequence.current){setData(response.clientOrder.paymentLifecycle);setError(false);}}).catch(()=>{if(active.current&&seq===sequence.current)setError(true);});},[orderId,send]);
 useEffect(()=>{active.current=true;void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible'&&!lock.current)void refresh();},10000);return()=>{active.current=false;clearInterval(timer);};},[refresh]);
 async function action(kind){
  if(lock.current||error||!data?.revision||readOnly||saved===kind)return;
  if(kind==='complaint'?(!capabilities.complaint||!data.canReportComplaint):(!capabilities.deleteCard||!data.canDeleteSavedCard))return;
  lock.current=true;setActionError('');
  try{
   const complaint=kind==='complaint';
   const result=await Swal.fire(withBaseOptions({title:complaint?text('Report a delivery problem','Meld fra om et leveringsproblem'):text('Remove saved card?','Fjern lagret kort?'),text:complaint?text('Describe the problem. Capture is paused only after the server confirms your report.','Beskriv problemet. Belastning stanses først når serveren bekrefter meldingen.'):text('This removes the saved payment credential, not an existing payment or refund.','Dette fjerner den lagrede betalingsopplysningen, ikke en eksisterende betaling eller refusjon.'),...(complaint?{input:'textarea',inputValidator:value=>String(value||'').trim().length>=10?undefined:text('Please enter at least 10 characters.','Skriv minst 10 tegn.')}:{}),showCancelButton:true,confirmButtonText:complaint?text('Send report','Send melding'):text('Remove card','Fjern kort')}));
   if(!result.isConfirmed||!active.current)return;
   setBusy(true);sequence.current++;
   const message=String(result.value||'').trim();const fingerprint=JSON.stringify({kind,revision:data.revision,message});if(!keys.current.has(fingerprint))keys.current.set(fingerprint,crypto.randomUUID());
   const response=await send({query:complaint?REPORT_PAYMENT_COMPLAINT:DELETE_SAVED_CARD,variables:{orderId,expectedRevision:data.revision,idempotencyKey:keys.current.get(fingerprint),...(complaint?{message}:{})}});
   const outcome=complaint?response?.reportOrderPaymentComplaint:response?.deleteOrderSavedCard;
   if(!outcome?.success){setActionError(outcome?.message||text('Your request was not accepted. Please check the details and try again.','Forespørselen ble ikke godkjent. Kontroller opplysningene og prøv igjen.'));await refresh();return;}
   if(active.current){setSaved(kind);await refresh();}
  }catch{if(active.current){setError(true);setActionError(text('We could not confirm whether your request was received. Refresh the status before trying again.','Vi kunne ikke bekrefte om forespørselen ble mottatt. Oppdater status før du prøver igjen.'));}}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 if(!capabilities?.lifecycle)return null;
 const card=safeCardMetadata(data?.card);let actionUrl=null;try{if(data?.actionRequired&&data?.actionUrl)actionUrl=checkoutPaymentUrl(data.actionUrl);}catch{/* Only trusted hosted payment links are followed. */}
 const formatMethod=raw=>{
  const upper=String(raw||'').trim().toUpperCase();
  if(['CARD','KORT','CREDIT_CARD','DEBIT_CARD','PAYMENT_CARD'].includes(upper))return text('Card','Kort');
  if(upper==='VIPPS')return 'Vipps';
  if(['INVOICE','CORPORATE_INVOICE','FAKTURA','B2B_INVOICE','PAY_BY_INVOICE'].includes(upper))return text('Invoice','Faktura');
  if(upper==='KLARNA')return 'Klarna';
  if(upper==='DINTERO')return text('Card / Vipps','Kort / Vipps');
  return raw||text('Unavailable','Ikke tilgjengelig');
 };
 const milestones=timelineRows(data,language);
 const money=value=>value!=null&&Number.isFinite(Number(value))?new Intl.NumberFormat('nb-NO',{style:'currency',currency:'NOK'}).format(Number(value)):text('Unavailable','Ikke tilgjengelig');
 return <section className={compact?'rounded-2xl border border-[#e7dfd5] bg-white p-5 text-[#302923] shadow-[0_4px_20px_rgba(50,34,18,0.03)]':'mx-4 my-3 rounded-xl border border-[#ded6ce] bg-white p-4 text-[#302923]'}>
  <div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff2e8] text-[#c96432]"><FiShield size={17}/></span><div><h3 className="text-sm font-semibold">{text('Payment schedule and protection','Betalingsplan og beskyttelse')}</h3><p className="mt-0.5 text-xs text-[#8a7c6e]">{text('Your payment details and important dates','Betalingsdetaljer og viktige datoer')}</p></div></div>
  {error&&<p role="alert" className="mt-2 text-sm text-red-800">{text('The latest status could not be confirmed. Refresh before retrying.','Siste status kunne ikke bekreftes. Oppdater før du prøver igjen.')} <button type="button" onClick={refresh} className="underline">{text('Refresh','Oppdater')}</button></p>}
  {actionError&&<p role="alert" className="mt-2 text-sm text-red-800">{actionError}</p>}
  {saved==='complaint'&&<p role="status" className="mt-2 text-sm text-green-800">{saved==='complaint'?text('Report saved. Check the confirmed capture status below.','Meldingen er lagret. Se bekreftet belastningsstatus nedenfor.'):text('Card removal requested. Waiting for the payment provider to confirm.','Fjerning av kort er forespurt. Venter på bekreftelse fra betalingsleverandøren.')}</p>}
  {saved==='delete'&&(!data?.providerTokenDeletionStatus||data.providerTokenDeletionStatus==='NONE')&&<p role="status" className="mt-2 text-sm">{text('Card removal requested. Waiting for confirmation.','Fjerning av kort er forespurt. Venter på bekreftelse.')}</p>}
  {data?.providerTokenDeletionStatus==='PENDING'&&<p role="status" className="mt-2 text-sm">{text('Card removal is in progress with the payment provider.','Sletting av kort hos betalingsleverandør pågår.')}</p>}
  {data?.providerTokenDeletionStatus==='COMPLETED'&&<p role="status" className="mt-2 text-sm text-green-800">{text('The saved card has been removed.','Lagret kort er fjernet.')}</p>}
  {data?.providerTokenDeletionStatus==='FAILED'&&<p role="alert" className="mt-2 text-sm text-red-800">{text('Card removal failed. Contact customer support.','Sletting av kort feilet. Kontakt kundeservice.')}</p>}
  {data&&<>
   <p className="mt-2 text-sm">{text('Method','Betalingsmåte')}: {formatMethod(data.method)}</p>
   {data.capturePaused&&<p role="status" className="mt-3 rounded-lg bg-amber-100 p-3 text-amber-950">{text('Capture is paused pending an admin decision.','Belastning er stanset i påvente av en administratoravgjørelse.')}</p>}
   {data.actionRequired&&<p role="status" className="mt-3 text-red-800">{text('Payment action is required. Follow the payment link or contact support before the deadline.','En betalingshandling kreves. Følg betalingslenken eller kontakt kundestøtte før fristen.')}</p>}
   <details className="group mt-4 rounded-xl border border-[#eee5dc]"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2"><FiCalendar className="text-[#c96432]"/>{text('View payment timeline','Se betalingstidslinje')}</span><FiChevronDown className="text-[#8a7c6e] transition group-open:rotate-180"/></summary><div className="border-t border-[#eee5dc] p-4">{milestones.length ? <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">{milestones.map(row=><div key={row.key} className="min-w-0 rounded-xl border border-[#eee5dc] bg-[#faf8f5] px-4 py-3"><dt className="text-xs font-medium leading-5 text-[#786a5d]">{row.label}</dt><dd className="mt-1 break-words text-sm font-semibold tabular-nums leading-5 text-[#302923]">{row.formatted}</dd></div>)}</dl> : <p className="text-sm text-[#786a5d]">{text('No payment timeline dates are available.','Ingen datoer er tilgjengelige i betalingstidslinjen.')}</p>}</div></details>
   {data.invoiceApprovalState==='DECLINED'&&<p role="status" className="mt-3 text-red-800">{text('Invoice was not approved. Use the secure payment link to choose card or Vipps.','Faktura ble ikke godkjent. Bruk den sikre betalingslenken for å velge kort eller Vipps.')}</p>}
   {data.refundState&&data.refundState!=='NONE'&&<p className="mt-3 text-sm">{text('Refund status','Refusjonsstatus')}: {data.refundState==='COMPLETED'?text('Refund confirmed to the original payment method.','Refusjon til opprinnelig betalingsmåte er bekreftet.'):data.refundState==='FAILED'?text('Refund needs support review.','Refusjonen må vurderes av kundestøtte.'):text('Refund or release is pending; it is not confirmed completed.','Refusjon eller frigivelse venter og er ikke bekreftet fullført.')}</p>}
   {data.invoiceProvider&&<p className="mt-3 text-sm">{text('Invoice provider','Fakturaleverandør')}: {data.invoiceProvider}. {data.invoiceApprovalValidityMessage}</p>}
   {data.invoiceApprovalExpiresAt&&<p className="mt-2 text-sm">{text('Invoice approval expires','Fakturagodkjenning utløper')}: {dateTime(data.invoiceApprovalExpiresAt,text,{showTimezone:false})}</p>}
   {card&&<div className="mt-3 text-sm"><p>{card.brand} •••• {card.last4}</p><p>{card.retainedByCustomer?text('Kept for future orders by your choice.','Beholdt for fremtidige bestillinger etter ditt valg.'):text('For this order only.','Kun for denne ordren.')}</p>{!readOnly&&capabilities.deleteCard&&data.canDeleteSavedCard&&(!data.providerTokenDeletionStatus||data.providerTokenDeletionStatus==='NONE')&&saved!=='delete'&&<button type="button" disabled={busy||error} onClick={()=>action('delete')} className="mt-2 font-semibold text-[#b7491b] underline">{text('Remove saved card','Fjern lagret kort')}</button>}</div>}
   {readOnly&&data.commissionPercent!=null&&<p className="mt-3 text-sm">{text('Platform commission','Plattformprovisjon')}: {data.commissionPercent}% · {text('Vendor amount','Leverandørbeløp')}: {money(data.vendorAmount)} · {text('Platform amount','Plattformbeløp')}: {money(data.platformAmount)}</p>}
   {!readOnly&&actionUrl&&!error&&<a href={actionUrl} className="mt-3 inline-flex rounded-lg bg-[#c65320] px-4 py-2 font-semibold text-white">{text('Continue secure payment','Fortsett sikker betaling')}</a>}
  </>}
 </section>;
}
