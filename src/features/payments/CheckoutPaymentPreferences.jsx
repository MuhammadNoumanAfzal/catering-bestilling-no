import {FiChevronDown,FiShield} from 'react-icons/fi';
import {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {graphqlRequest} from '../../lib/api/graphqlClient';
import {buildCheckoutPreviewPayload} from '../checkOut/api/checkoutMappers';
import {paymentCapabilities,CHECKOUT_PAYMENT_OPTIONS} from './paymentLifecycle.js';
import {dateTime} from '../offers/offerFormat.js';
export default function CheckoutPaymentPreferences({carts,checkoutType,formState,updateField}){
 const {i18n}=useTranslation();const text=(en,no)=>/^(no|nb|nn)/i.test(i18n.language)?no:en;
 const [result,setResult]=useState({enabled:false,rows:[],error:false});
 const inputs=carts.map(cart=>{try{return buildCheckoutPreviewPayload({cart,checkoutType,formState});}catch{return null;}});
 const signature=JSON.stringify(inputs);
 useEffect(()=>{let active=true;
  paymentCapabilities(graphqlRequest).then(async capabilities=>{
   if(!capabilities.options){if(active)setResult({enabled:false,rows:[],error:false});return;}
   const parsed=JSON.parse(signature);if(parsed.some(row=>!row?.eventDate||!row?.eventTime||!row?.deliveryPostalCode)){if(active)setResult({enabled:true,rows:[],error:true});return;}
   const rows=await Promise.all(parsed.map(async input=>{const data=await graphqlRequest({query:CHECKOUT_PAYMENT_OPTIONS,variables:{input}});if(!data?.checkoutPaymentOptions?.policyVersion)throw new Error('Unavailable');return {vendorId:input.vendorId,...data.checkoutPaymentOptions};}));
   if(active)setResult({enabled:true,rows,error:false,signature});
  }).catch(()=>{if(active)setResult({enabled:true,rows:[],error:true});});
  return()=>{active=false;};
 },[signature]);
 const rows=result.signature===signature?result.rows:[];
 const methods=['CARD','VIPPS',...(checkoutType==='corporate'?['INVOICE']:[])].filter(method=>rows.length>0&&rows.every(row=>row.supportedMethods?.includes(method)));
 const versions=Object.fromEntries(rows.map(row=>[row.vendorId,row.policyVersion]));
 function choose(method){updateField('paymentChoice',method);updateField('keepCard',false);updateField('paymentPolicyVersions',versions);}
 return <section id="checkout-payment-preferences" className="rounded-xl border border-[#e8d9ca] bg-white p-4 text-[#302923]">
  <h3 className="font-semibold">{text('Payment','Betaling')}</h3>
  <p className="mt-2 text-sm">{text('Delivery country: Norway. Postcodes must contain four digits.','Leveringsland: Norge. Postnummer må inneholde fire sifre.')}</p>
  {result.enabled?<>
   {result.error||!rows.length?<p role="status" className="mt-3 text-sm text-amber-900">{text('Complete your delivery details to check available payment methods.','Fyll ut leveringsdetaljene for å se tilgjengelige betalingsmåter.')}</p>:<>
    <label className="mt-3 block text-sm font-semibold">{text('Payment method','Betalingsmåte')}<select id="checkout-payment-method" required value={formState.paymentChoice||'AUTO'} onChange={event=>choose(event.target.value)} className="mt-2 block w-full rounded-lg border border-[#ded6ce] bg-white p-3"><option value="AUTO" disabled>{text('Choose payment method','Velg betalingsmåte')}</option>{methods.map(method=><option key={method} value={method}>{method==='CARD'?text('Card','Kort'):method==='INVOICE'?text('Invoice — companies only','Faktura — kun bedrifter'):'Vipps'}</option>)}</select></label>
    {formState.paymentChoice==='CARD'&&rows.every(row=>row.canKeepCard===true)&&<label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={formState.keepCard===true} onChange={event=>{updateField('keepCard',event.target.checked);updateField('paymentPolicyVersions',versions);}}/><span>{text('Keep my card for future orders (optional).','Behold kortet mitt for fremtidige bestillinger (valgfritt).')}</span></label>}
    {formState.paymentChoice==='CARD'&&<p className="mt-2 text-sm">{text('Card details are entered securely with Dintero. Your card details are handled by Dintero. Choose whether to keep your card for future orders.','Kortopplysninger registreres sikkert hos Dintero. Kun en leverandørtoken, korttype og de fire siste sifrene kan beholdes for denne ordren. Uten ditt valg om å beholde kortet slettes ordretoken etter betaling eller avbestilling.')}</p>}
    {rows.map(row=><div key={row.vendorId} className="mt-3 rounded-lg bg-[#fff5eb] p-3 text-sm"><p>{formState.paymentChoice==='INVOICE'?text('No card hold applies to approved invoice payments.','Ingen kortreservasjon gjelder for godkjent fakturabetaling.'):row.authorizationRequiredNow?text('Payment authorization is required at checkout.','Betalingsgodkjenning kreves i kassen.'):row.authorizationScheduledAt?(formState.paymentChoice==='CARD'?text('Your card is set up at checkout. Scheduled reservation: ','Kortet registreres i kassen. Planlagt reservasjon: '):text('Scheduled reservation: ','Planlagt reservasjon: '))+dateTime(row.authorizationScheduledAt,text):row.unavailableReason}</p>{formState.paymentChoice==='INVOICE'&&<p>{row.invoiceApprovalValidityMessage||text('Invoice is subject to provider approval. If declined, choose card or Vipps.','Faktura krever godkjenning fra leverandøren. Ved avslag velger du kort eller Vipps.')}</p>}</div>)}
   </>}
  </>:<p className="mt-3 text-sm">{text('Available payment methods are shown in secure Dintero checkout.','Tilgjengelige betalingsmåter vises i Dinteros sikre kasse.')}</p>}
  <details className="group mt-4 overflow-hidden rounded-xl border border-[#e9dfd6] bg-[#fdfbf9]">
   <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-[#302923] [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2.5"><FiShield className="shrink-0 text-[#c65320]" size={16}/>{text('Payment and cancellation terms','Betalings- og avbestillingsvilk?r')}</span><FiChevronDown className="shrink-0 text-[#8b7a6c] transition group-open:rotate-180" size={17}/></summary>
   <div className="border-t border-[#e9dfd6] px-4 py-4">
     <div className="border-t border-[#eee6df] py-4 first:border-t-0 first:pt-0 last:pb-0"><h4 className="text-[13px] font-semibold text-[#302923]">{text('Card reservations','Kortreservasjon')}</h4><p className="mt-1.5 text-[13px] leading-6 text-[#6f6257]">{text('Card hold: five days before delivery when the vendor notice limit is three days or less; seven days before delivery when the limit is longer. Orders placed after the hold date require authorization at checkout.','Kortreservasjon: fem dager før levering når leverandørens frist er tre dager eller mindre, ellers sju dager før levering. Bestillinger etter reservasjonsdatoen krever godkjenning i kassen.')}</p></div>
     <div className="border-t border-[#eee6df] py-4 first:border-t-0 first:pt-0 last:pb-0"><h4 className="text-[13px] font-semibold text-[#302923]">{text('Vipps and payment reminders','Vipps og betalingsp?minnelser')}</h4><p className="mt-1.5 text-[13px] leading-6 text-[#6f6257]">{text('For Vipps, a payment link is emailed on the reservation day. Late orders require approval at checkout. If a card reservation fails, you receive a payment link and reminder. Unpaid orders may be cancelled at the 72-hour deadline; orders with confirmed held funds are protected from this automatic cancellation.','For Vipps sendes en betalingslenke på e-post på reservasjonsdagen. Sene bestillinger krever godkjenning i kassen. Ved mislykket kortreservasjon får du betalingslenke og påminnelse. Ubetalte bestillinger kan avbestilles ved 72-timersfristen; bestillinger med bekreftet reservasjon er beskyttet mot denne automatiske avbestillingen.')}</p></div>
     <div className="border-t border-[#eee6df] py-4 first:border-t-0 first:pt-0 last:pb-0"><h4 className="text-[13px] font-semibold text-[#302923]">{text('Payment after delivery','Betaling etter levering')}</h4><p className="mt-1.5 text-[13px] leading-6 text-[#6f6257]">{text('Payment is due for capture 24 hours after confirmed delivery. A complaint within that period pauses capture for an admin decision. Company invoice requires provider approval and has no card hold.','Betaling skal belastes 24 timer etter bekreftet levering. En klage innen fristen stanser belastningen frem til en administrator avgjør saken. Bedriftsfaktura krever leverandørgodkjenning og har ingen kortreservasjon.')}</p></div>
     <div className="border-t border-[#eee6df] py-4 first:border-t-0 first:pt-0 last:pb-0"><h4 className="text-[13px] font-semibold text-[#302923]">{text('Cancellation and refunds','Avbestilling og refusjon')}</h4><p className="mt-1.5 text-[13px] leading-6 text-[#6f6257]">{text('Cancellation more than 72 hours before delivery: no charge. From 72 to 24 hours: 50%. Less than 24 hours: 100%. Refunds return through the original payment method.','Avbestilling mer enn 72 timer før levering: ingen kostnad. Fra 72 til 24 timer: 50 %. Under 24 timer: 100 %. Refusjon skjer gjennom opprinnelig betalingsmåte.')}</p></div>
   </div></details>
 </section>;
}
