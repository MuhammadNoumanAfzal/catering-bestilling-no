import {dateTime} from '../../offers/offerFormat.js';
import {FiX,FiCreditCard} from "react-icons/fi";
import {graphqlRequest} from "../../../lib/api/graphqlClient";
import {showAuthErrorAlert} from "../../../utils/alerts";

import {MODIFICATION_PRICING_CONTEXT,fetchModificationPreview,buildOrderModificationPreviewInput,orderModificationAmounts,previewMatchesOrder,guestCountUnchangedTotalWarning,minimumModificationGuests} from "../api/modificationPricing.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { normalizeModifyOrderTime } from "../utils/modifyOrderTime.js";
import PreferredTimePicker from "../../../components/shared/PreferredTimePicker";
import {
  formatCurrency,
} from "../../checkOut/components/summary/checkoutSummaryUtils";
import {
  createInitialModifyOrderFormState,
  MODIFY_ORDER_PLACEHOLDERS,
} from "../constants/modifyOrderForm";
import { fetchVendorProfileBySlug } from "../../vendor/api/vendorService";
import { fetchAvailableDeliverySlots } from "../../checkOut/api";
import { useBookingCalendar } from "../../vendor/hooks/useBookingCalendar";
import { getTodayDateValue } from "../utils/orderFlowValidation";
import {
  getConfiguredDeliverySlotsForDate,
  isVendorAvailableForPostalCode,
  isVendorClosedOnDate,
  isVendorDeliverySlotAvailable,
} from "../../vendor/services/vendorAvailability";
import {
  applyAdvanceNotice,
  getAdvanceNotice,
  noticeLabelParts,
  selectionMeetsAdvanceNotice,
} from "../../vendor/services/advanceNotice.js";

function formatDisplayDate(value, language) {
  if (!value) {
    return "";
  }

  const parsed = new Date(`${value}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(language === "no" ? "nb-NO" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function formatSlotList(slots = []) {
  return slots
    .map((slot) => `${slot?.start ?? ""}-${slot?.end ?? ""}`.replace("-", " - "))
    .filter(Boolean)
    .join(", ");
}

function formatDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeTime24h(value) {
  return normalizeModifyOrderTime(value);
}

function parseTimeToMinutes(value) {
  const normalized = normalizeTime24h(value);
  if (!normalized) {
    return null;
  }

  const [hours, minutes] = normalized.split(":").map(Number);
  return hours * 60 + minutes;
}

function isToday(dateValue) {
  return `${dateValue ?? ""}`.trim() === getTodayDateValue();
}

function validateModifyForm(formState, t, vendorProfile = null, unchangedSchedule = false, unchangedPostalCode = false) {
  const address = `${formState.address ?? ""}`.trim();
  const city = `${formState.city ?? ""}`.trim();
  const postalCode = `${formState.postalCode ?? ""}`.trim();
  const date = `${formState.date ?? ""}`.trim();
  const time = normalizeTime24h(formState.time);
  const personCount = Number(formState.personCount);
  const today = getTodayDateValue();

  if (!date) {
    return t("modifyOrder.errors.selectDate");
  }

  if (!unchangedSchedule && date < today) {
    return t("modifyOrder.errors.futureDate");
  }

  if (!time) {
    return t("modifyOrder.errors.selectTime");
  }

  if (!/^\d{2}:\d{2}$/.test(time)) {
    return t("modifyOrder.errors.time24h");
  }

  if (!unchangedSchedule && isToday(date)) {
    const selectedMinutes = parseTimeToMinutes(time);
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    if (selectedMinutes != null && selectedMinutes < currentMinutes) {
      return t("modifyOrder.errors.futureTimeToday");
    }
  }

  if (!address) {
    return t("modifyOrder.errors.enterAddress");
  }

  if (!city) {
    return t("modifyOrder.errors.enterCity");
  }

  if (!postalCode) {
    return t("modifyOrder.errors.enterPostalCode");
  }

  if (!/^\d{4}$/.test(postalCode.replace(/\s+/g, ""))) {
    return t("modifyOrder.errors.postalCodeFormat");
  }

  if (!Number.isInteger(personCount) || personCount < 1) {
    return t("modifyOrder.errors.personCount");
  }

  if (vendorProfile) {
    if (!unchangedPostalCode && !isVendorAvailableForPostalCode(vendorProfile, postalCode)) {
      return t("modifyOrder.errors.vendorPostalUnavailable", {
        postalCode,
        vendor: vendorProfile.name || t("modifyOrder.thisVendor"),
      });
    }

    if (unchangedSchedule) return "";

    if (isVendorClosedOnDate(vendorProfile, date)) {
      return t("modifyOrder.errors.vendorClosedOnDate", {
        vendor: vendorProfile.name || t("modifyOrder.thisVendor"),
      });
    }

    const availableSlots = getConfiguredDeliverySlotsForDate(vendorProfile, date);
    if (availableSlots.length === 0) {
      return t("modifyOrder.errors.vendorUnavailableOnDate", {
        vendor: vendorProfile.name || t("modifyOrder.thisVendor"),
      });
    }

    if (!isVendorDeliverySlotAvailable(vendorProfile, date, time)) {
      return t("modifyOrder.errors.vendorUnavailableAtTime", {
        vendor: vendorProfile.name || t("modifyOrder.thisVendor"),
        time,
      });
    }
  }

  return "";
}

export default function ModifyOrderModal({
  error = "",
  initialValue,
  isLoading = false,
  isSaving = false,
  onCancel,
  onSave,
  page = false,
}) {
  const { t, i18n } = useTranslation();
  const submissionAttempt=useRef(null);
  const lastPreviewAlert = useRef("");
  const [formState, setFormState] = useState(() =>
    createInitialModifyOrderFormState(initialValue),
  );
  const [pricingContext, setPricingContext] = useState(null);
  const [liveEstimate, setLiveEstimate] = useState(null);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [estimateError, setEstimateError] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [vendorProfile, setVendorProfile] = useState(null);
  const [isVendorAvailabilityLoading, setIsVendorAvailabilityLoading] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [liveSlots, setLiveSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const selectedDate = initialValue?.date
      ? new Date(`${initialValue.date}T00:00:00`)
      : new Date();
    return new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  });

  useEffect(() => {
    setFormState(createInitialModifyOrderFormState(initialValue));
    setValidationError("");
  }, [initialValue?.orderId, initialValue?.address, initialValue?.addressLine2, initialValue?.city, initialValue?.postalCode, initialValue?.date, initialValue?.time, initialValue?.personCount, initialValue?.additionalDetails]);

  useEffect(() => {
    let isMounted = true;
    const vendorSlug = `${initialValue?.vendorSlug ?? ""}`.trim();

    if (!vendorSlug) {
      setVendorProfile(null);
      setIsVendorAvailabilityLoading(false);
      return () => {
        isMounted = false;
      };
    }

    setIsVendorAvailabilityLoading(true);

    fetchVendorProfileBySlug(vendorSlug)
      .then((profile) => {
        if (isMounted) {
          setVendorProfile(profile || null);
        }
      })
      .catch(() => {
        if (isMounted) {
          setVendorProfile(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsVendorAvailabilityLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [initialValue?.vendorSlug]);

  const formattedDate = useMemo(
    () => formatDisplayDate(formState.date, i18n.language),
    [formState.date, i18n.language],
  );
  const normalizedTime = useMemo(
    () => normalizeTime24h(formState.time),
    [formState.time],
  );
  const [itemEdits, setItemEdits] = useState([]);
  const isMultiMenuOrder = itemEdits.length > 1;
  const activeItemEdits = useMemo(() => itemEdits.filter((item) => !item.removed), [itemEdits]);
  const minimumGuests = useMemo(() => minimumModificationGuests(pricingContext?.items), [pricingContext]);
  const guestCountInvalid = isMultiMenuOrder
    ? activeItemEdits.length === 0 || activeItemEdits.some((item) => !Number.isInteger(Number(item.personCount)) || Number(item.personCount) < item.minimumGuests)
    : !Number.isInteger(Number(formState.personCount)) || Number(formState.personCount) < minimumGuests;
  const minimumGuestMessage = /^(no|nb|nn)/i.test(i18n.language) ? `Minimum antall gjester for denne menyen er ${minimumGuests}.` : `The minimum number of guests for this menu is ${minimumGuests}.`;
  const unchangedSchedule = formState.date === initialValue?.date && normalizedTime === normalizeTime24h(initialValue?.time);
  const unchangedPostalCode = String(formState.postalCode || "").replace(/\s/g, "") === String(initialValue?.postalCode || "").replace(/\s/g, "");
  const bookingProducts = useMemo(() => (pricingContext?.items || []).map(item => item.product).filter(product => product?.id), [pricingContext?.items]);
  const productIds = useMemo(() => [...new Set(bookingProducts.map(product => String(product.id)))], [bookingProducts]);
  const bookingVendor = useMemo(() => vendorProfile ? { ...vendorProfile, bookingProducts } : null, [vendorProfile, bookingProducts]);
  const advanceNotice = useMemo(
    () => getAdvanceNotice(vendorProfile ? [vendorProfile] : [], bookingProducts),
    [vendorProfile, bookingProducts],
  );
  const bookingDates = useBookingCalendar([bookingVendor], calendarMonth, isCalendarOpen);
  useEffect(() => {
    let active = true;
    const vendorId = pricingContext?.vendor?.id;
    if (!vendorId || !formState.date) { setLiveSlots([]); setSlotsLoading(false); return () => { active = false; }; }
    setSlotsLoading(true); setSlotsError(false); setLiveSlots([]);
    fetchAvailableDeliverySlots({ vendorId, date: formState.date, productIds }).then((slots) => {
      if (active) setLiveSlots(slots.map((slot) => ({ ...slot, start: normalizeTime24h(slot.start), end: normalizeTime24h(slot.end) })));
    }).catch(() => { if (active) setSlotsError(true); }).finally(() => { if (active) setSlotsLoading(false); });
    return () => { active = false; };
  }, [pricingContext?.vendor?.id, formState.date, productIds]);
  const deliverySlots = useMemo(() => {
    const available = liveSlots.filter((slot) => !slot.isFullyBooked && slot.remainingCapacity > 0);
    if (formState.date === initialValue?.date) return available;
    return applyAdvanceNotice(available, formState.date, vendorProfile ? [vendorProfile] : [], bookingProducts).filter((slot) => !slot.isFullyBooked);
  }, [liveSlots, formState.date, initialValue?.date, vendorProfile, bookingProducts]);
  const scheduleAvailable = unchangedSchedule || (!slotsLoading && !slotsError && deliverySlots.some((slot) => normalizedTime >= slot.start && normalizedTime < slot.end));
  const selectedDeliverySlot = useMemo(
    () =>
      deliverySlots.find(
        (slot) => normalizedTime >= slot.start && normalizedTime < slot.end,
      ) || null,
    [deliverySlots, normalizedTime],
  );
  const editableDeliverySlot = selectedDeliverySlot || deliverySlots[0] || null;
  const calendarDays = useMemo(
    () =>
      Array.from({ length: 42 }, (_, index) => {
        const firstWeekday = (calendarMonth.getDay() + 6) % 7;
        const date = new Date(
          calendarMonth.getFullYear(),
          calendarMonth.getMonth(),
          index - firstWeekday + 1,
        );
        const value = formatDateValue(date);
        const isCurrentMonth = date.getMonth() === calendarMonth.getMonth();
        const minAllowedDate = advanceNotice.minDate || getTodayDateValue();
        const isAvailable =
          isCurrentMonth &&
          (value === initialValue?.date || value >= minAllowedDate) &&
          Boolean(vendorProfile) &&
          (value === initialValue?.date || bookingDates[value] === true) &&
          (value === initialValue?.date || getConfiguredDeliverySlotsForDate(vendorProfile, value).length > 0);

        return { date, value, isAvailable };
      }),
    [calendarMonth, vendorProfile, bookingDates, initialValue?.date, advanceNotice.minDate],
  );
  const availabilityState = useMemo(() => {
    if (!vendorProfile) {
      return null;
    }

    const vendorName = vendorProfile.name || t("modifyOrder.thisVendor");
    const normalizedPostalCode = `${formState.postalCode ?? ""}`.replace(/\s+/g, "");

    if (!formState.date || !normalizedPostalCode || !normalizedTime) {
      return {
        tone: "info",
        title: t("modifyOrder.availabilityNeedsInputTitle"),
        message: t("modifyOrder.availabilityNeedsInputMessage"),
      };
    }

    if (!/^\d{4}$/.test(normalizedPostalCode)) {
      return {
        tone: "error",
        title: t("modifyOrder.unavailableTitle"),
        message: t("modifyOrder.errors.postalCodeFormat"),
      };
    }

    if (!unchangedPostalCode && !isVendorAvailableForPostalCode(vendorProfile, normalizedPostalCode)) {
      return {
        tone: "error",
        title: t("modifyOrder.unavailableTitle"),
        message: t("modifyOrder.errors.vendorPostalUnavailable", {
          postalCode: normalizedPostalCode,
          vendor: vendorName,
        }),
      };
    }

    if (unchangedSchedule) return null;

    if (isVendorClosedOnDate(vendorProfile, formState.date)) {
      return {
        tone: "error",
        title: t("modifyOrder.unavailableTitle"),
        message: t("modifyOrder.errors.vendorClosedOnDate", {
          vendor: vendorName,
        }),
      };
    }

    const availableSlots = getConfiguredDeliverySlotsForDate(vendorProfile, formState.date);
    const slotSummary = formatSlotList(availableSlots);

    if (availableSlots.length === 0) {
      return {
        tone: "error",
        title: t("modifyOrder.unavailableTitle"),
        message: t("modifyOrder.errors.vendorUnavailableOnDate", {
          vendor: vendorName,
        }),
      };
    }

    if (!isVendorDeliverySlotAvailable(vendorProfile, formState.date, normalizedTime)) {
      return {
        tone: "error",
        title: t("modifyOrder.unavailableTitle"),
        message: t("modifyOrder.errors.vendorUnavailableAtTime", {
          vendor: vendorName,
          time: normalizedTime,
        }),
        details: slotSummary
          ? t("modifyOrder.availableWindows", { windows: slotSummary })
          : "",
      };
    }

    return {
      tone: "success",
      title: t("modifyOrder.availableTitle"),
      message: t("modifyOrder.vendorAvailable", {
        vendor: vendorName,
      }),
      details: slotSummary
        ? t("modifyOrder.availableWindows", { windows: slotSummary })
        : "",
    };
  }, [formState.date, formState.postalCode, normalizedTime, t, vendorProfile, unchangedSchedule, unchangedPostalCode]);
  useEffect(() => {
    if (!initialValue?.orderId) return;
    let active = true; setPricingContext(null); setItemEdits([]);
    graphqlRequest({query: MODIFICATION_PRICING_CONTEXT, variables:{id:initialValue.orderId}})
      .then(data=>{
        if(!active) return;
        const ctx = data?.clientOrder || null;
        setPricingContext(ctx);
        const ctxItems = Array.isArray(ctx?.items) ? ctx.items : [];
        if (ctxItems.length > 0) {
          setItemEdits(ctxItems.map((it) => ({
            orderItemId: String(it.id),
            productId: it.product?.id ? String(it.product.id) : "",
            productName: it.productName || "Menu",
            quantity: Math.max(1, Number(it.quantity) || 1),
            personCount: Math.max(1, Number(it.personCount || ctx?.personCount) || 1),
            minimumGuests: Math.max(1, Number(it.product?.minimumGuests) || 1),
            removed: false,
          })));
        }
      })
      .catch(()=>{if(active)setEstimateError(true);});
    return ()=>{active=false;};
  },[initialValue?.orderId]);
  const serializedItemEdits = useMemo(() => {
    if (!isMultiMenuOrder) return undefined;
    return itemEdits.map((it) => ({
      orderItemId: it.orderItemId,
      productId: it.productId,
      productName: it.productName,
      quantity: it.removed ? 0 : it.quantity,
      personCount: Math.max(1, Number(it.personCount) || 1),
      removed: Boolean(it.removed),
    }));
  }, [isMultiMenuOrder, itemEdits]);
  const effectivePersonCountForPreview = useMemo(() => {
    if (!isMultiMenuOrder) return formState.personCount;
    if (activeItemEdits.length === 0) return Number(formState.personCount) || 1;
    return Math.max(1, ...activeItemEdits.map((it) => Number(it.personCount) || 1));
  }, [isMultiMenuOrder, activeItemEdits, formState.personCount]);
  const estimateInput = useMemo(() => {
    try {
      return buildOrderModificationPreviewInput(pricingContext, {
        ...formState,
        personCount: effectivePersonCountForPreview,
        time: normalizedTime,
        ...(serializedItemEdits ? { items: serializedItemEdits } : {}),
      });
    } catch { return null; }
  },[pricingContext,formState.date,formState.time,formState.address,formState.addressLine2,formState.city,formState.postalCode,effectivePersonCountForPreview,serializedItemEdits,normalizedTime]);
  useEffect(() => {
    let active=true;setLiveEstimate(null);setEstimateError(false);
    if(!estimateInput){setEstimateLoading(false);return;}
    setEstimateLoading(true);
    const timer=setTimeout(()=>{
      fetchModificationPreview(graphqlRequest,{orderId:initialValue.orderId,input:estimateInput})
        .then(data=>{if(active){const preview=data?.orderModificationPreview;if(!preview || (preview.proposedTotal==null && preview.isEligible!==false))throw new Error("Estimate unavailable");setLiveEstimate({...preview,_inputSignature:JSON.stringify(estimateInput)});}})
        .catch(()=>{if(active)setEstimateError(true);})
        .finally(()=>{if(active)setEstimateLoading(false);});
    },250);
    return()=>{active=false;clearTimeout(timer);};
  },[estimateInput,initialValue?.orderId]);
  const currentEstimate = liveEstimate?._inputSignature === JSON.stringify(estimateInput) ? liveEstimate : null;
  useEffect(() => {
    if (isSaving || pricingContext?.canModify === false) return;
    if (currentEstimate?.isEligible === true) {
      lastPreviewAlert.current = "";
      return;
    }
    const reason = currentEstimate?.isEligible === false ? currentEstimate.eligibilityReason : "";
    if (reason && reason !== lastPreviewAlert.current) {
      lastPreviewAlert.current = reason;
      void showAuthErrorAlert(reason, /^(no|nb|nn)/i.test(i18n.language) ? "Endringen kan ikke sendes" : "Change cannot be submitted");
    }
  }, [currentEstimate, i18n.language, isSaving, pricingContext?.canModify]);
  const estimateMatchesOrder = previewMatchesOrder(currentEstimate, pricingContext);
  const amounts = orderModificationAmounts(estimateMatchesOrder ? currentEstimate : null, pricingContext?.grandTotal ?? initialValue?.currentTotal);
  const unchangedGuestTotal = currentEstimate?.guestCountAffectsPrice == null && guestCountUnchangedTotalWarning(pricingContext,estimateInput,amounts);

  const updateField = (key, value) => {
    setValidationError("");
    setFormState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleDeliveryDateSelect = (date) => {
    const minAllowedDate = advanceNotice.minDate || getTodayDateValue();
    if (date !== initialValue?.date && (date < minAllowedDate || bookingDates[date] !== true || (vendorProfile && getConfiguredDeliverySlotsForDate(vendorProfile, date).length === 0))) {
      return;
    }

    setValidationError("");
    setFormState((current) => date === current.date ? current : ({ ...current, date, time: "" }));
    setIsCalendarOpen(false);
  };

  const handleSubmit = () => {
    const nb = /^(no|nb|nn)/i.test(i18n.language);
    if (isMultiMenuOrder) {
      if (activeItemEdits.length === 0) {
        setValidationError(nb ? "Bestillingen må ha minst én meny." : "The order must keep at least one menu.");
        return;
      }
      const invalidMenu = activeItemEdits.find((it) => !Number.isInteger(Number(it.personCount)) || Number(it.personCount) < it.minimumGuests);
      if (invalidMenu) {
        setValidationError(
          nb
            ? `${invalidMenu.productName}: minimum ${invalidMenu.minimumGuests} gjester.`
            : `${invalidMenu.productName}: minimum ${invalidMenu.minimumGuests} guests required.`,
        );
        return;
      }
    } else if (!Number.isInteger(Number(formState.personCount)) || Number(formState.personCount) < minimumGuests) {
      setValidationError(t("modifyOrder.minimumGuests", { count: minimumGuests, defaultValue: `Minimum ${minimumGuests} guests required.` }));
      return;
    }
    if (!unchangedSchedule && advanceNotice.hours > 0 && !selectionMeetsAdvanceNotice(formState.date, normalizedTime, vendorProfile ? [vendorProfile] : [], bookingProducts)) {
      const nb = /^(no|nb|nn)/i.test(i18n.language);
      setValidationError(
        nb
          ? `Denne leverandøren krever minst ${advanceNotice.hours} timer forhåndsvarsel.`
          : `Order requires at least ${advanceNotice.hours} hours of advance notice.`,
      );
      return;
    }
    if (!scheduleAvailable) { setValidationError(t("checkout.slotUnavailableMessage")); return; }
    const nextValidationError = validateModifyForm(formState, t, vendorProfile, unchangedSchedule, unchangedPostalCode);

    if (nextValidationError) {
      setValidationError(nextValidationError);
      return;
    }

    if (isVendorAvailabilityLoading && !unchangedSchedule) {
      setValidationError(t("modifyOrder.checkingAvailability"));
      return;
    }

    if (estimateLoading || estimateError || !currentEstimate || !estimateMatchesOrder || currentEstimate.isEligible !== true || currentEstimate.cutoffDeadlinePassed === true || amounts.proposed == null) {
      setValidationError(currentEstimate?.eligibilityReason || t('modifyEnhance.estimateError'));
      return;
    }

    const values={
      address: formState.address.trim(),
      addressLine2: formState.addressLine2.trim(),
      city: formState.city.trim(),
      postalCode: formState.postalCode.trim(),
      date: formState.date,
      time: normalizedTime,
      personCount: Math.max(1, Number(effectivePersonCountForPreview) || 1),
      additionalDetails: formState.additionalDetails.trim(),
      expectedInvoiceRevision:currentEstimate.expectedInvoiceRevision,
      ...(serializedItemEdits ? { items: serializedItemEdits } : {}),
    };
    if(!Number.isSafeInteger(values.expectedInvoiceRevision)||values.expectedInvoiceRevision<0){setValidationError(t("modifyEnhance.estimateError"));return;}
    const fingerprint=JSON.stringify({orderId:initialValue.orderId,...values});
    if(submissionAttempt.current?.fingerprint!==fingerprint)submissionAttempt.current={fingerprint,key:crypto.randomUUID()};
    onSave({...values,idempotencyKey:submissionAttempt.current.key});
  };

  return (
    <div className={page ? "mx-auto w-full max-w-5xl" : "fixed inset-0 z-[80] flex items-center justify-center bg-[#1a1410]/50 px-3 py-3 backdrop-blur-[2px] sm:px-4 sm:py-4"}>
      <div role={page ? undefined : "dialog"} aria-modal={page ? undefined : "true"} aria-labelledby="modify-order-title" className={`${page ? "w-full" : "flex max-h-[calc(100dvh-24px)] w-full max-w-[760px] flex-col"} overflow-hidden rounded-[18px] border border-[#e7d9ce] bg-white shadow-[0_12px_40px_rgba(20,15,10,0.10)] [&_button:enabled]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_input]:text-[13px] [&_textarea]:text-[13px] [&_.type-subpara]:mb-1 [&_.type-subpara]:text-[12px]`}>
        <header className="flex items-start justify-between gap-4 border-b border-[#ece5dd] bg-white px-5 py-4">
          <div><h2 id="modify-order-title" className="text-[19px] font-semibold tracking-tight text-[#30251d]">{t("modifyEnhance.title")}</h2><p className="mt-1 text-xs text-[#9c8773]">{t("modifyEnhance.subtitle")}</p></div>
          <button type="button" disabled={isSaving} onClick={onCancel} aria-label={t("alerts.cancel")} className="rounded-lg p-2 text-[#9b8776] hover:bg-[#f7f3ee]">{page ? t("alerts.cancel") : <FiX size={18}/>}</button>
        </header>
        <div className={page ? "space-y-4 px-4 py-4 sm:px-6" : "min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"}>
          {pricingContext?.modificationCutoff && <p className="text-[13px]!">{t('modifyEnhance.cutoff',{defaultValue:i18n.language.startsWith('no')?'Frist for endringer':'Modification deadline'})}: {dateTime(pricingContext.modificationCutoff,(en,no)=>/^(no|nb|nn)/i.test(i18n.language)?no:en,{showTimezone:false})}</p>}
          {pricingContext?.canModify===false && <p role="alert" className="text-[14px]! text-red-800">{pricingContext.modificationIneligibilityReason || t('modifyOrder.noLongerModifiable')}</p>}
          {currentEstimate?.requiresCustomerReauthorization===true && <p role="status" className="text-[14px]! text-amber-900">{t('modifyEnhance.reauthorization',{defaultValue:/^(no|nb|nn)/i.test(i18n.language)?'Endringen kan kreve ny betalingsgodkjenning.':'This change may require new payment authorization.'})}</p>}
          <section className="rounded-xl border border-[#eadfce] bg-[#fbf8f3] p-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div><p className="text-[11px] text-[#9d8872]">{t("modifyEnhance.current")}</p><p className="mt-1 text-lg font-semibold tabular-nums text-[#382d24]">{amounts.current==null ? t("modifyEnhance.unavailable") : formatCurrency(amounts.current)}</p></div>
              <div><p className="text-[11px] text-[#9d8872]">{t("modifyEnhance.estimate")}</p><p className="mt-1 text-lg font-semibold tabular-nums text-[#ba6537]">{estimateLoading?t("modifyEnhance.calculating"):amounts.proposed==null?t("modifyEnhance.unavailable"):formatCurrency(amounts.proposed)}</p></div>
              <div className="col-span-2 border-t border-[#eaddcb] pt-2 sm:col-span-1 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"><p className="text-[11px] text-[#9d8872]">{amounts.delta<0 ? t('modifyEnhance.decreaseLabel',{defaultValue:i18n.language.startsWith('no')||i18n.language.startsWith('nb')?'Reduksjon i estimert total':'Decrease in estimated total'}) : t("modifyEnhance.difference")}</p><p className="mt-1 text-lg font-semibold tabular-nums">{amounts.delta==null?t("modifyEnhance.unavailable"):(amounts.delta>0?"+":"")+formatCurrency(amounts.delta)}</p></div>
            </div>
            {currentEstimate && amounts.delta < 0 && <p className="mt-3 text-xs leading-5 text-[#786557]">{t('modifyEnhance.decreaseSettlement',{defaultValue:/^(no|nb|nn)/i.test(i18n.language)?'En eventuell tilbakebetaling eller frigivelse m\u00e5 bekreftes etter godkjenning.':'Any refund or release must be confirmed after approval.'})}</p>}
            {estimateMatchesOrder && currentEstimate?.pricingExplanation && <p className="mt-3 rounded-lg bg-[#f7f2ec] px-3 py-2 text-xs leading-5 text-[#69584a]">{(() => {
              const exp = String(currentEstimate.pricingExplanation || "");
              if (/^(no|nb|nn)/i.test(i18n.language)) return exp;
              const perPersonMatch = exp.match(/^Pris beregnet per person for (\d+) gjester\.$/i);
              if (perPersonMatch) return `Price calculated per person for ${perPersonMatch[1]} guests.`;
              if (exp.includes("kun fastpris-pakker")) return "This order contains only fixed-price packages, so changing the guest count does not affect the total price.";
              return exp;
            })()}</p>}
            {estimateMatchesOrder && Array.isArray(currentEstimate?.items) && currentEstimate.items.length > 0 && <details className="mt-3 border-t border-[#eaddcb] pt-3 text-sm text-[#69584a]"><summary className="cursor-pointer font-semibold">{t('modifyEnhance.pricingBreakdown',{defaultValue:/^(no|nb|nn)/i.test(i18n.language)?'Prisdetaljer':'Price breakdown'})}</summary><ul className="mt-3 space-y-2">{currentEstimate.items.map((item,index)=>{const nb=/^(no|nb|nn)/i.test(i18n.language);const details=[];if(item.unitPrice!=null && item.unitPrice!=='' && Number.isFinite(Number(item.unitPrice)))details.push(formatCurrency(Number(item.unitPrice))+(item.scalesWithGuestCount===true?(nb?' per gjest':' per guest'):(nb?' per enhet':' per item')));if(item.scalesWithGuestCount===true && item.proposedPersonCount!=null)details.push(`${item.proposedPersonCount} ${nb?'gjester':'guests'}`);if(Number(item.quantity)>1)details.push(`${nb?'Antall':'Quantity'}: ${item.quantity}`);return <li key={item.orderItemId || index} className="rounded-lg border border-[#f0e9e1] bg-white px-3 py-3"><div className="flex justify-between gap-3"><span className="font-semibold text-[#382d24]">{item.productName || t('checkoutPage.item')}</span><span className="shrink-0 font-semibold tabular-nums text-[#382d24]">{item.proposedLineTotal!=null && item.proposedLineTotal!=='' && Number.isFinite(Number(item.proposedLineTotal)) ? formatCurrency(Number(item.proposedLineTotal)) : t('modifyEnhance.unavailable')}</span></div>{details.length>0&&<p className="mt-1.5 text-xs leading-5 text-[#78695b]">{details.join(' · ')}</p>}</li>;})}</ul></details>}
            {unchangedGuestTotal && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{t('modifyEnhance.unchangedGuestTotal',{defaultValue:/^(no|nb|nn)/i.test(i18n.language)?'Antall gjester er endret, men estimert total er uendret. Dette kan skyldes fastpris. Kontroller prisen med leverandøren hvis du forventet en endring.':'The guest count changed, but the estimated total is unchanged. This may be due to fixed pricing. Check the price with the vendor if you expected a change.'})}</p>}
            {currentEstimate?.isEligible === false && <p role="alert" className="mt-3 text-xs text-red-700">{currentEstimate.eligibilityReason || t("modifyEnhance.unavailable")}</p>}
            <p className="mt-3 text-[11px] leading-5 text-[#9a826a]">{estimateError?t("modifyEnhance.estimateError"):/^(no|nb|nn)/i.test(i18n.language)?'Dette er et estimat. Endelig beløp bekreftes når endringene gjennomføres.':'This is an estimate. The final amount is confirmed when the changes are applied.'}</p>
          </section>
          {error || validationError ? (
            <div className="rounded-[14px] border border-[#f1c8bb] bg-[#fff5f1] px-4 py-3 text-sm text-[#8a5642]">
              {validationError || error}
            </div>
          ) : null}

          {isLoading ? (
            <div className="rounded-[14px] border border-[#efe4da] bg-[#fcf8f4] px-4 py-6 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#cf6e38] border-t-transparent"></div>
              <p className="mt-3 text-sm text-[#6f665d]">
                {t("modifyOrder.loading")}
              </p>
            </div>
          ) : null}

          <section className="rounded-2xl border border-[#eee4da] bg-white p-4 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a48673]">
                  {t("modifyEnhance.schedule")}
                </p>
              </div>
              {formState.date && normalizedTime ? (
                <span className="shrink-0 rounded-full bg-[#eaf5ee] px-2.5 py-1 text-[11px] font-semibold text-[#2f7a45]">
                  {t("modifyEnhance.selected")}
                </span>
              ) : null}
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(190px,0.8fr)_minmax(0,1.7fr)] lg:gap-7">
            <label className="block">
              <span className="type-subpara mb-2 block text-[#2d2d2d]">
                {t("orderConfirmed.date")}
              </span>
              <div className="relative">
                <button
                  type="button"
                  disabled={isLoading || isSaving || isVendorAvailabilityLoading || !vendorProfile}
                  onClick={() => setIsCalendarOpen((current) => !current)}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-[#dad1c8] bg-white px-4 text-left text-sm font-medium text-[#26211d] outline-none transition hover:border-[#cf6e38] disabled:cursor-not-allowed disabled:bg-[#faf7f4] disabled:text-[#a2978c]"
                >
                  <span>{formattedDate || t("modifyEnhance.chooseDate")}</span>
                  <span className="text-[#cf6e38]">&#128197;</span>
                </button>
                {isCalendarOpen ? (
                  <div className="absolute left-0 top-[calc(100%+8px)] z-40 w-[300px] rounded-[16px] border border-[#dfd4cb] bg-white p-3 shadow-[0_18px_38px_rgba(55,34,19,0.18)]">
                    <div className="mb-3 flex items-center justify-between">
                      <button type="button" onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} className="rounded-full px-2 py-1 text-[18px] text-[#6f6056] hover:bg-[#faf4ef]">&#8249;</button>
                      <strong className="text-[14px] text-[#2b231e]">
                        {calendarMonth.toLocaleString(i18n.language.startsWith("no")?"nb-NO":"en-GB", { month: "long", year: "numeric" })}
                      </strong>
                      <button type="button" onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} className="rounded-full px-2 py-1 text-[18px] text-[#6f6056] hover:bg-[#faf4ef]">&#8250;</button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#8c7a6e]">
                      {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => <span key={day}>{day}</span>)}
                    </div>
                    <div className="mt-2 grid grid-cols-7 gap-1">
                      {calendarDays.map(({ date, value, isAvailable }) => {
                        const isSelected = value === formState.date;
                        return (
                          <button
                            key={value}
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => handleDeliveryDateSelect(value)}
                            className={`h-9 rounded-[8px] text-[12px] font-semibold transition ${isSelected ? "bg-[#cf6e38] text-white" : isAvailable ? "cursor-pointer text-[#2b231e] hover:bg-[#fff0e8] hover:text-[#cf6e38]" : "cursor-not-allowed text-[#c9beb5] line-through"}`}
                          >
                            {date.getDate()}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-3 border-t border-[#efe4dc] pt-2 text-[11px] leading-4 text-[#8a7161]">
                      {t("modifyEnhance.availableDates")}
                    </p>
                  </div>
                ) : null}
              </div>
              {advanceNotice.hours > 0 ? (() => {
                const nb = /^(no|nb|nn)/i.test(i18n.language);
                const hours = advanceNotice.hours;
                const days = Math.round((hours / 24) * 10) / 10;
                const daysPart = hours >= 24 ? (nb ? ` (${days} ${days === 1 ? "dag" : "dager"})` : ` (${days} ${days === 1 ? "day" : "days"})`) : "";
                return (
                  <p className="mt-1.5 text-[11px] leading-4 text-[#7c5c46]">
                    {nb
                      ? `Denne leverandøren krever minst ${hours} timer${daysPart} forhåndsvarsel.`
                      : `This vendor requires at least ${hours} hours${daysPart} advance notice.`}
                  </p>
                );
              })() : null}
              {!vendorProfile ? (
                <p className="mt-1 text-[11px] text-[#8b8177]">
                  {isVendorAvailabilityLoading
                    ? t("modifyOrder.checkingAvailability")
                    : t("modifyOrder.loadFailed")}
                </p>
              ) : null}
            </label>

            <div className="block">
              <span className="type-subpara mb-2 block text-[#2d2d2d]">
                {t("menu.time")}
              </span>
              {!formState.date ? (
                <div className="h-10 rounded-[10px] border border-[#dad1c8] bg-[#faf7f4] px-3 py-2.5 text-sm text-[#9b8f84]">
                  {t("modifyEnhance.chooseDateFirst")}
                </div>
              ) : isLoading || isVendorAvailabilityLoading || slotsLoading || !vendorProfile ? (
                <div className="rounded-[10px] border border-[#dad1c8] bg-[#faf7f4] px-3 py-2 text-sm text-[#8b8177]">
                  {isLoading || isVendorAvailabilityLoading || slotsLoading
                    ? t("modifyOrder.loading")
                    : t("modifyOrder.loadFailed")}
                </div>
              ) : slotsError || deliverySlots.length === 0 ? (
                <div className="rounded-[10px] border border-[#f1c8bb] bg-[#fff5f1] px-3 py-2 text-sm text-[#8a5642]">
                  {unchangedSchedule ? t("modifyEnhance.selected") : slotsError ? t("menu.availabilityCheckFailed") : t("modifyEnhance.noTimes")}
                </div>
              ) : (
                <div className="space-y-4">
                  <fieldset>
                    <legend className="mb-2 text-xs font-semibold text-[#786a5d]">{t("modifyEnhance.window")}</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {liveSlots.map(slot => {
                        const unavailable = slot.isFullyBooked || Number(slot.remainingCapacity) <= 0;
                        const selected = selectedDeliverySlot?.start === slot.start && selectedDeliverySlot?.end === slot.end;
                        return <button key={slot.start+slot.end} type="button" aria-pressed={selected} disabled={isLoading || isSaving || unavailable} onClick={() => updateField("time", slot.start)} className={`min-h-14 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf6e38] ${selected ? "border-[#cf6e38] bg-[#fff1e8] text-[#a8431c]" : unavailable ? "cursor-not-allowed border-[#eee9e4] bg-[#faf9f7] text-[#a99d93]" : "border-[#e3d8cc] bg-white text-[#3a2d25] hover:border-[#cf6e38] hover:bg-[#fffaf6]"}`}><span className="block">{slot.label}</span>{unavailable && <span className="mt-1 block text-xs font-normal">{t("modifyEnhance.noTimes")}</span>}</button>;
                      })}
                    </div>
                  </fieldset>
                  <div><p className="mb-2 text-xs font-semibold text-[#786a5d]">{t("menu.time")}</p>
                  <PreferredTimePicker
                    value={normalizedTime}
                    onChange={(value) => updateField("time", value)}
                    selectedDate={formState.date}
                    minTimeValue={editableDeliverySlot?.start || ""}
                    maxTimeValue={editableDeliverySlot?.end || ""}
                    placeholder="HH:MM"
                  />
                  </div>
                </div>
              )}
              {!unchangedSchedule && normalizedTime && !slotsLoading && !slotsError && !scheduleAvailable && <p role="alert" className="mt-2 text-sm text-red-700">{currentEstimate?.eligibilityReason || t("checkout.slotUnavailableMessage")}</p>}
            </div>
            </div>
          </section>

          <section className="rounded-[14px] border border-[#eee4da] bg-white p-3">
            <div className="mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a48673]">
                {t("modifyEnhance.delivery")}
              </p>
            </div>
          <label className="block">
            <span className="type-subpara mb-2 block text-[#2d2d2d]">
              {t("checkout.address")}
            </span>
            <input
              value={formState.address}
              onChange={(event) => updateField("address", event.target.value)}
              placeholder={MODIFY_ORDER_PLACEHOLDERS.address}
              disabled={isLoading || isSaving}
              className="h-10 w-full rounded-[10px] border border-[#dad1c8] bg-white px-3 text-[#26211d] outline-none transition placeholder:text-[#a2978c] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
            />
          </label>

          {isMultiMenuOrder ? (
            <div className="mt-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a48673]">
                {/^(no|nb|nn)/i.test(i18n.language) ? "Menyer og antall gjester" : "Menus & guests"}
              </p>
              {itemEdits.map((it) => {
                const nb = /^(no|nb|nn)/i.test(i18n.language);
                const canRemove = activeItemEdits.length > 1;
                const updateItemGuests = (nextVal) => {
                  setValidationError("");
                  setItemEdits((prev) =>
                    prev.map((row) =>
                      row.orderItemId === it.orderItemId
                        ? { ...row, personCount: nextVal }
                        : row,
                    ),
                  );
                };
                const toggleRemove = () => {
                  setValidationError("");
                  if (!it.removed && !canRemove) return;
                  setItemEdits((prev) =>
                    prev.map((row) =>
                      row.orderItemId === it.orderItemId
                        ? { ...row, removed: !row.removed }
                        : row,
                    ),
                  );
                };
                return (
                  <div
                    key={it.orderItemId}
                    className={`rounded-xl border p-3.5 transition ${
                      it.removed
                        ? "border-red-200 bg-red-50/50 opacity-75"
                        : "border-[#e6dcd2] bg-[#fcfaf7]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className={`text-sm font-semibold text-[#26211d] ${it.removed ? "line-through text-[#8c7b6f]" : ""}`}>
                          {it.productName}
                        </p>
                        <p className="text-xs text-[#786a5d]">
                          {it.removed
                            ? (nb ? "Merket for fjerning" : "Marked for removal")
                            : (nb ? `Minimum ${it.minimumGuests} gjester` : `Minimum ${it.minimumGuests} guests`)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isLoading || isSaving || (!it.removed && !canRemove)}
                        onClick={toggleRemove}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          it.removed
                            ? "border-[#cf6e38] bg-white text-[#cf6e38] hover:bg-[#fff4ee]"
                            : "border-red-200 bg-white text-red-700 hover:bg-red-50"
                        }`}
                      >
                        {it.removed
                          ? (nb ? "Angre" : "Undo")
                          : (nb ? "Fjern meny" : "Remove")}
                      </button>
                    </div>
                    {!it.removed ? (
                      <div className="mt-2.5 inline-flex h-9 w-full max-w-[200px] items-center overflow-hidden rounded-[10px] border border-[#dad1c8] bg-white">
                        <button
                          type="button"
                          onClick={() => updateItemGuests(Math.max(it.minimumGuests, Number(it.personCount) - 1))}
                          disabled={isLoading || isSaving || Number(it.personCount) <= it.minimumGuests}
                          className="h-full w-10 border-r border-[#dad1c8] text-[16px] text-[#322d29] transition hover:bg-[#faf5f0] disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={it.minimumGuests}
                          step="1"
                          value={it.personCount}
                          disabled={isLoading || isSaving}
                          onChange={(e) => updateItemGuests(e.target.value === "" ? "" : Number(e.target.value))}
                          onBlur={() => {
                            if (!Number.isInteger(Number(it.personCount)) || Number(it.personCount) < it.minimumGuests) {
                              updateItemGuests(it.minimumGuests);
                            }
                          }}
                          className="h-full min-w-0 flex-1 bg-white text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateItemGuests(Number(it.personCount) + 1)}
                          disabled={isLoading || isSaving}
                          className="h-full w-10 border-l border-[#dad1c8] text-[16px] text-[#322d29] transition hover:bg-[#faf5f0]"
                        >
                          +
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {!isMultiMenuOrder ? (
            <label className="block min-w-0">
              <span className="type-subpara mb-2 block text-[#2d2d2d]">
                {t("orderConfirmed.personCount")}
              </span>
              <div className="inline-flex h-10 w-full items-center overflow-hidden rounded-[10px] border border-[#dad1c8] bg-white">
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      "personCount",
                      Math.max(minimumGuests, Number(formState.personCount) - 1),
                    )
                  }
                  disabled={isLoading || isSaving || !pricingContext || Number(formState.personCount) <= minimumGuests}
                  className="h-full w-11 border-r border-[#dad1c8] text-[18px] text-[#322d29] transition hover:bg-[#faf5f0]"
                >
                  -
                </button>
                <input aria-label={t("orderConfirmed.personCount")} aria-invalid={guestCountInvalid} aria-describedby="minimum-guests-help" type="number" inputMode="numeric" min={minimumGuests} step="1" value={formState.personCount} disabled={isLoading||isSaving||!pricingContext} onChange={event=>updateField("personCount",event.target.value)} onBlur={() => { if (guestCountInvalid) { if (!lastPreviewAlert.current) void showAuthErrorAlert(minimumGuestMessage); updateField("personCount", minimumGuests); } }} className="h-full min-w-0 flex-1 bg-white text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                <button
                  type="button"
                  onClick={() =>
                    updateField("personCount", Number(formState.personCount) + 1)
                  }
                  disabled={isLoading || isSaving || !pricingContext}
                  className="h-full w-11 border-l border-[#dad1c8] text-[18px] text-[#322d29] transition hover:bg-[#faf5f0]"
                >
                  +
                </button>
              </div>
              {pricingContext && <p id="minimum-guests-help" role={guestCountInvalid ? "alert" : undefined} className={`mt-2 text-sm ${guestCountInvalid ? "text-red-700" : "text-[#786a5d]"}`}>{minimumGuestMessage}</p>}
            </label>
            ) : null}

            <label className="block min-w-0">
              <span className="type-subpara mb-2 block break-words text-[#2d2d2d]">
                {t("checkout.apartmentFloorOptional")}
              </span>
              <input
                value={formState.addressLine2}
                onChange={(event) =>
                  updateField("addressLine2", event.target.value)
                }
                placeholder={MODIFY_ORDER_PLACEHOLDERS.addressLine2}
                disabled={isLoading || isSaving}
                className="h-10 w-full rounded-[10px] border border-[#dad1c8] bg-white px-3 text-[#26211d] outline-none transition placeholder:text-[#a2978c] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
              />
            </label>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="type-subpara mb-2 block text-[#2d2d2d]">
                {t("checkout.city")}
              </span>
              <input
                value={formState.city}
                onChange={(event) => updateField("city", event.target.value)}
                placeholder={MODIFY_ORDER_PLACEHOLDERS.city}
                disabled={isLoading || isSaving}
                className="h-10 w-full rounded-[10px] border border-[#dad1c8] bg-white px-3 text-[#26211d] outline-none transition placeholder:text-[#a2978c] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
              />
            </label>

            <label className="block">
              <span className="type-subpara mb-2 block text-[#2d2d2d]">
                {t("checkout.postalCode")}
              </span>
              <input
                value={formState.postalCode}
                onChange={(event) =>
                  updateField("postalCode", event.target.value)
                }
                placeholder={MODIFY_ORDER_PLACEHOLDERS.postalCode}
                disabled={isLoading || isSaving}
                className="h-10 w-full rounded-[10px] border border-[#dad1c8] bg-white px-3 text-[#26211d] outline-none transition placeholder:text-[#a2978c] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
              />
            </label>
          </div>
          </section>

          {isVendorAvailabilityLoading ? (
            <div className="rounded-[14px] border border-[#efe4da] bg-[#fcf8f4] px-4 py-3 text-sm text-[#6f665d]">
              {t("modifyOrder.checkingAvailability")}
            </div>
          ) : availabilityState && availabilityState.tone !== "success" ? (
            <div
              className={`rounded-[14px] border px-4 py-3 text-sm ${
                availabilityState.tone === "success"
                  ? "border-[#cce8d3] bg-[#effaf2] text-[#256c3c]"
                  : availabilityState.tone === "error"
                    ? "border-[#f1c8bb] bg-[#fff5f1] text-[#8a5642]"
                    : "border-[#d6e3f5] bg-[#f5f9ff] text-[#355276]"
              }`}
            >
              <p className="font-semibold">
                {availabilityState.title}
              </p>
              <p className="mt-1">
                {availabilityState.message}
              </p>
              {availabilityState.details ? (
                <p className="mt-1 text-[12px] opacity-90">
                  {availabilityState.details}
                </p>
              ) : null}
            </div>
          ) : null}

          <label className="block">
            <span className="type-subpara mb-2 block text-[#2d2d2d]">
              {t("modifyOrder.additionalDetails")}
            </span>
            <textarea
              value={formState.additionalDetails}
              onChange={(event) =>
                updateField("additionalDetails", event.target.value)
              }
              placeholder={MODIFY_ORDER_PLACEHOLDERS.additionalDetails}
              disabled={isLoading || isSaving}
              rows={2}
              className="min-h-[56px] w-full resize-y rounded-[10px] border border-[#dad1c8] bg-white px-3 py-2 text-[#26211d] outline-none transition placeholder:text-[#a2978c] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
            />
          </label>
        </div>

        <div className="shrink-0 border-t border-[#eee4da] bg-white px-4 py-3 sm:px-6">
          {validationError || error ? (
            <p role="alert" aria-live="assertive" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {validationError || error}
            </p>
          ) : null}
          <p className="mb-3 flex items-start gap-2 text-[11px] leading-5 text-[#a18c76]"><FiCreditCard className="mt-0.5 shrink-0" size={14}/>{t("modifyEnhance.paymentHint")}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="mr-auto"><p className="text-[10px] text-[#a18c76]">{t("modifyEnhance.estimate")}</p><p className="text-base font-semibold tabular-nums text-[#9f5d36]">{estimateLoading?t("modifyEnhance.calculating"):amounts.proposed==null?t("modifyEnhance.unavailable"):formatCurrency(amounts.proposed)}</p></div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="rounded-[10px] border border-[#d9cec4] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#2b2622] transition hover:bg-[#faf7f3] sm:w-auto"
          >
            {t("alerts.cancel")}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || isSaving || (isVendorAvailabilityLoading && !unchangedSchedule) || !scheduleAvailable || guestCountInvalid || estimateLoading || estimateError || !currentEstimate || !estimateMatchesOrder || currentEstimate.isEligible !== true || amounts.proposed == null}
            className="cursor-pointer rounded-[10px] bg-[#cf6e38] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#bb602d] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isSaving ? t("modifyOrder.sending") : t("modifyOrder.sendRequest")}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
