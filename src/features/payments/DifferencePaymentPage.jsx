import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useAuth} from '../auth/hooks/useAuth';
import {graphqlRequest} from '../../lib/api/graphqlClient';
import {loadDifferenceReview,createDifferencePayment} from './differencePayment.js';
export default function DifferencePaymentPage(){
 const {orderId}=useParams();const [search]=useSearchParams();const {isLoggedIn,user}=useAuth();
 return <DifferencePaymentContent key={String(user?.id)+':'+orderId+':'+search.get('adjustmentId')} orderId={orderId} adjustmentId={search.get('adjustmentId')} isLoggedIn={isLoggedIn}/>;
}
function DifferencePaymentContent({orderId,adjustmentId,isLoggedIn}){
 const {i18n}=useTranslation();const text=(en,no)=>/^(no|nb|nn)/i.test(i18n.resolvedLanguage||i18n.language)?no:en;
 const [state,setState]=useState({loading:true,review:null,error:false});const [busy,setBusy]=useState(false);const pending=useRef(false);const active=useRef(true);
 const load=useCallback(()=>loadDifferenceReview(graphqlRequest,orderId,adjustmentId).then(review=>{if(active.current)setState({loading:false,review,error:false});}).catch(()=>{if(active.current)setState({loading:false,review:null,error:true});}),[orderId,adjustmentId]);
 useEffect(()=>{active.current=true;if(isLoggedIn)void load();const check=()=>{if(document.visibilityState==='visible'&&!pending.current)void load();};const timer=isLoggedIn?setInterval(check,5000):null;return()=>{active.current=false;if(timer)clearInterval(timer);};},[isLoggedIn,load]);
 async function pay(){if(pending.current||!state.review||state.review.settled)return;pending.current=true;setBusy(true);try{const url=await createDifferencePayment(graphqlRequest,state.review,window.location.origin);if(active.current)window.location.assign(url);}catch(err){if(active.current)setState({loading:false,review:null,error:true,reference:err?.supportReference||'',code:err?.code||'',message:err?.safeMessage||''});}finally{pending.current=false;if(active.current)setBusy(false);}}
 const money=value=>new Intl.NumberFormat(/^(no|nb|nn)/i.test(i18n.language)?'nb-NO':'en-GB',{style:'currency',currency:'NOK'}).format(value);
 return <main className="min-h-screen bg-[#f4f1ee] px-4 py-8 text-[#201b17]"><section className="mx-auto max-w-xl rounded-xl border border-[#e8ded5] bg-white p-5 sm:p-7">
  <Link to={'/orders/'+encodeURIComponent(orderId)} className="text-[14px]! font-medium text-[#b7491b]">{text('Back to order','Tilbake til ordren')}</Link>
  <h1 className="mt-5 text-[28px]! font-semibold">{text('Pay the order difference','Betal ordredifferansen')}</h1>
  {!isLoggedIn?<Link to="/signin" state={{from:{pathname:window.location.pathname,search:window.location.search}}} className="mt-4 inline-block text-[#b7491b]">{text('Sign in to continue','Logg inn for a fortsette')}</Link>:state.loading?<p role="status" className="mt-4">{text('Loading payment details...','Laster betalingsdetaljer...')}</p>:state.error?<div role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-red-900"><p>{state.message || text('The difference payment could not be verified or started. Refresh the details before retrying. If you have already paid, wait for confirmation or contact support.','Differansebetalingen kunne ikke bekreftes eller startes. Oppdater detaljene for du prover igjen. Har du allerede betalt, vent pa bekreftelse eller kontakt kundestotte.')}</p>{state.reference&&<p className="mt-2 text-sm">{text('Support reference','Referanse')}: {state.reference}</p>}<button type="button" onClick={load} className="mt-3 font-semibold underline">{text('Refresh details','Oppdater detaljer')}</button></div>:state.review&&<>
   <p className="mt-4 text-[16px]!">{state.review.order.vendor?.name}</p>
   <p className="mt-2 text-[14px]!">{text('Change request','Endringsforesporsel')} #{state.review.request.id}</p>
   <div className="mt-5 rounded-lg bg-[#fff3e9] p-4"><p className="text-[14px]!">{text('Additional amount','Tilleggsbelop')}</p><p className="mt-1 text-[28px]! font-semibold">{money(state.review.amount)}</p></div>
   {state.review.settled?<p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-green-900">{text('This adjustment is settled.','Denne justeringen er gjort opp.')}</p>:<><p className="mt-4 text-[14px]!">{text('This payment covers only the approved order difference. It does not charge the full order again.','Denne betalingen dekker bare den godkjente ordredifferansen, ikke hele ordren pa nytt.')}</p><button type="button" disabled={busy} onClick={pay} className="mt-5 w-full rounded-lg bg-[#c65320] px-4 py-3 text-[16px]! font-semibold text-white hover:bg-[#a84218] disabled:opacity-50">{busy?text('Opening secure payment...','Apner sikker betaling...'):text('Continue with Dintero','Fortsett med Dintero')}</button></>}
  </>}
 </section></main>;
}
