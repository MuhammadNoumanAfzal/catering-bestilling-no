import {paymentCapabilities} from '../../payments/paymentLifecycle.js';
import {graphqlRequest} from '../../../lib/api/graphqlClient';
import useOfferRestoration from '../../offers/useOfferRestoration';
import { offerMatchesCheckout, restoreCatalogueSummary } from '../../offers/offerModel';
import {paymentPagePath} from "../../payments/checkoutModel.js";
import { checkoutPaymentUrl } from "../../payments/dinteroClient.js";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import i18n from "../../../i18n";
import { updateStandaloneItem } from "../../menu/utils/standaloneCart.js";
import { getCheckoutValidationFieldErrors } from "../api/checkoutValidationErrors.js";
import { useAuth } from "../../auth";
import { useBrowseFilters } from "../../../app/context/BrowseFiltersContext";
import { updateAddOnQuantity } from "../utils/updateAddOnQuantity";
import { getVendorTotals } from "../components/summary/checkoutSummaryUtils";
import {
} from "../../vendor";
import {
  clearAllStoredOrderSummaries,
  clearStoredOrderSummary,
  readAllStoredOrderSummaries,
  writeOrderSummary,
} from "../../vendor/utils/orderSummaryStorage";
import {
  buildCheckoutAddressFields,
  readSavedAddresses,
  writeSavedAddresses,
  writeSavedSettings,
} from "../../../utils/customerProfileStorage";
import {
  confirmRemoveItem,
  promptSignInRequired,
  showAuthErrorAlert,
  showOrderPlacedSuccess,
} from "../../../utils/alerts";
import { writePlacedOrderDraft } from "../../order/services";
import {
  fetchAvailableDeliverySlots,
  fetchCheckoutAutofillProfile,
  fetchCheckoutPreview,
  placeCheckoutOrders,
} from "../api";
import {
  createInitialCheckoutFormState,
  VALID_CHECKOUT_TYPES,
} from "../constants/checkoutForm";
import { validateCheckoutForm } from "../../order/utils/orderFlowValidation";
import { applyAdvanceNotice, intersectAvailableSlots } from "../../vendor/services/advanceNotice.js";
import { hasBookableSlot } from "../../vendor/services/bookingAvailability.js";

function collectAvailabilityMessages(availability) {
  if (!availability || availability.isValid !== false) {
    return [];
  }

  const errors = Array.isArray(availability.errors) ? availability.errors : [];
  const warnings = Array.isArray(availability.warnings) ? availability.warnings : [];

  return [...errors, ...warnings]
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }

      if (item && typeof item === "object") {
        return `${item.message ?? ""}`.trim();
      }

      return "";
    })
    .filter(Boolean);
}

function applyDeliveryLocation(form, locationValue) {
  const postalCode = `${locationValue ?? ""}`.trim();
  if (!/^\d{4}$/.test(postalCode) || postalCode === form.deliveryPostalCode) return form;
  const next = {
    ...form,
    deliveryPostalCode: postalCode,
    deliveryAddress: "",
    deliveryAddressLine2: "",
    deliveryCity: "",
    selectedDeliveryAddressId: "",
  };
  return form.invoiceSameAsDelivery ? { ...next, ...getMirroredInvoiceFields(next) } : next;
}

const CHECKOUT_DRAFT_STORAGE_KEY = "checkout-form-draft";

function readCheckoutDrafts() {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const rawValue = window.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY);
    return rawValue ? JSON.parse(rawValue) : {};
  } catch {
    return {};
  }
}

function readCheckoutFormDraft(type) {
  const drafts = readCheckoutDrafts();
  return type ? drafts[type] ?? null : null;
}

function writeCheckoutFormDraft(type, formState) {
  if (typeof window === "undefined" || !type) {
    return;
  }

  const drafts = readCheckoutDrafts();
  drafts[type] = formState;
  window.sessionStorage.setItem(CHECKOUT_DRAFT_STORAGE_KEY, JSON.stringify(drafts));
}

function clearCheckoutFormDraft(type) {
  if (typeof window === "undefined" || !type) {
    return;
  }

  const drafts = readCheckoutDrafts();
  delete drafts[type];

  if (Object.keys(drafts).length === 0) {
    window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
    return;
  }

  window.sessionStorage.setItem(CHECKOUT_DRAFT_STORAGE_KEY, JSON.stringify(drafts));
}

function getMirroredInvoiceFields(formState) {
  return {
    ...buildCheckoutAddressFields(
      "invoice",
      {
        id: formState.selectedDeliveryAddressId || "",
        label: formState.deliveryAddressLabel || "",
        contactName: formState.deliveryContactName || "",
        addressLine1: formState.deliveryAddress || "",
        addressLine2: formState.deliveryAddressLine2 || "",
        city: formState.deliveryCity || "",
        postalCode: formState.deliveryPostalCode || "",
        phoneNumber: formState.deliveryPhoneNumber || "",
        instructions: formState.deliveryInstructions || "",
      },
      formState.deliveryAddress || "",
    ),
  };
}

function getSelectedAddress(addresses, addressId) {
  if (!Array.isArray(addresses) || addresses.length === 0 || !addressId) {
    return null;
  }

  return addresses.find((address) => address.id === addressId) ?? null;
}

function hasMeaningfulAddressValue(value) {
  return Boolean(`${value ?? ""}`.trim());
}

function shouldOpenDeliveryAddressEditor(message) {
  const normalizedMessage = `${message ?? ""}`.toLowerCase();

  return (
    normalizedMessage.includes("delivery address") ||
    normalizedMessage.includes("delivery postal code") ||
    normalizedMessage.includes("delivery city") ||
    normalizedMessage.includes("does not deliver to postal code")
  );
}

function shouldOpenInvoiceAddressEditor(message) {
  const normalizedMessage = `${message ?? ""}`.toLowerCase();

  return (
    normalizedMessage.includes("invoice address") ||
    normalizedMessage.includes("invoice postal code") ||
    normalizedMessage.includes("invoice city")
  );
}

function getCartMinimumPersonCount(cart) {
  const items = Array.isArray(cart?.orderSummary?.items)
    ? cart.orderSummary.items
    : [];

  return (
    items
      .filter((item) => !item?.isAddOn && item?.addOnType !== "INDEPENDENT")
      .reduce((highestMinimum, item) => {
        const nextMinimum = Math.max(
          1,
          Number(
            item?.minimumGuests ??
              item?.totalServes ??
              item?.serves ??
              1,
          ) || 1,
        );

        return Math.max(highestMinimum, nextMinimum);
      }, 1)
  );
}

export function useCheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { checkoutType } = useParams();
  const normalizedType = VALID_CHECKOUT_TYPES.includes(checkoutType)
    ? checkoutType
    : null;
  const { isLoggedIn, user } = useAuth();
  const { locationValue } = useBrowseFilters();
  const [carts, setCarts] = useState([]);
  const [formState, setFormState] = useState(() => createInitialCheckoutFormState());
  const [deliveryAddresses, setDeliveryAddresses] = useState(() =>
    readSavedAddresses("delivery"),
  );
  const [invoiceAddresses, setInvoiceAddresses] = useState(() =>
    readSavedAddresses("invoice"),
  );
  const [isDeliveryAddressEditing, setIsDeliveryAddressEditing] = useState(false);
  const [isInvoiceAddressEditing, setIsInvoiceAddressEditing] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isAutofilling, setIsAutofilling] = useState(false);
  const [deliverySlots, setDeliverySlots] = useState([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isLoadingPricing, setIsLoadingPricing] = useState(false);
  const [pricingError, setPricingError] = useState("");
  const [checkoutErrorMessage, setCheckoutErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const updateField = (key, value) => {
    setCheckoutErrorMessage("");
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const nextErrors = { ...current };
      delete nextErrors[key];
      return nextErrors;
    });
    setFormState((current) => {
      const nextState = { ...current, [key]: value };

      if (key === "invoiceSameAsDelivery") {
        if (value) {
          return {
            ...nextState,
            ...getMirroredInvoiceFields(nextState),
          };
        }

        return nextState;
      }

      if (
        current.invoiceSameAsDelivery &&
        key.startsWith("delivery")
      ) {
        return {
          ...nextState,
          ...getMirroredInvoiceFields(nextState),
        };
      }

      return nextState;
    });
  };

  const updateCartField = (key, value) => {
    setCheckoutErrorMessage("");
    setCarts((current) =>
      current.map((cart) => ({
        ...cart,
        orderSummary: {
          ...cart.orderSummary,
          [key]: value,
        },
      })),
    );
  };

  const handleAddOnQuantityChange = (vendorSlug, itemId, quantity) => {
    setCheckoutErrorMessage("");
    setCarts((current) => current.map((cart) => cart.vendor.slug !== vendorSlug ? cart : {
      ...cart, orderSummary: updateAddOnQuantity(cart.orderSummary, itemId, quantity),
    }));
  };

  const handleStandaloneItemChange = (vendorSlug, itemId, changes) => {
    setCheckoutErrorMessage("");
    setCarts((current) => current.map((cart) => cart.vendor.slug !== vendorSlug ? cart : {
      ...cart, orderSummary: updateStandaloneItem(cart.orderSummary, itemId, changes),
    }));
  };

  const handleDateChange = (dateValue) => {
    updateField("date", dateValue);
    updateCartField("deliveryDate", dateValue);
    updateField("time", "");
    updateCartField("deliveryTime", "");
    return true;
  };

  useEffect(() => {
    const requestedOffer=new URLSearchParams(location.search).get("offerRequest");
    const storedCarts = readAllStoredOrderSummaries().filter(cart=>!requestedOffer || (cart.orderSummary.offer?.requestId || cart.orderSummary.suspendedOffer?.requestId)===requestedOffer);
    const prefilledFormState = location.state?.prefillCheckoutForm;
    const savedDraft = readCheckoutFormDraft(normalizedType);
    const offerCart=storedCarts.find(cart=>cart.orderSummary.offer);

    setCarts(storedCarts);
    setFormState((current) => applyDeliveryLocation({
      ...current,
      ...createInitialCheckoutFormState(storedCarts[0]),
      ...(savedDraft ?? {}),
      ...(prefilledFormState ?? {}),
      ...(offerCart ? {date:offerCart.orderSummary.deliveryDate,time:offerCart.orderSummary.deliveryTime,personCount:offerCart.orderSummary.personCount,deliveryPostalCode:offerCart.orderSummary.offer.postalCode} : {}),
    }, offerCart?.orderSummary.offer.postalCode || locationValue));
  }, [location.state, location.search, locationValue, normalizedType]);

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    let isMounted = true;
    const hasSavedDraft = Boolean(readCheckoutFormDraft(normalizedType));

    async function autofillCheckoutProfile() {
      setIsAutofilling(true);

      try {
        const profile = await fetchCheckoutAutofillProfile();

        if (!isMounted) {
          return;
        }

        writeSavedSettings(profile.settings);

        writeSavedAddresses("delivery", profile.deliveryAddresses);
        setDeliveryAddresses(profile.deliveryAddresses);

        writeSavedAddresses("invoice", profile.invoiceAddresses);
        setInvoiceAddresses(profile.invoiceAddresses);

        if (!hasSavedDraft) {
          setFormState((current) => applyDeliveryLocation({
            ...current,
            ...profile.formState,
            ...(readAllStoredOrderSummaries().some(cart=>cart.orderSummary.offer) ? {date:current.date,time:current.time,personCount:current.personCount,deliveryPostalCode:current.deliveryPostalCode} : {}),
          }, readAllStoredOrderSummaries().some(cart=>cart.orderSummary.offer) ? current.deliveryPostalCode : locationValue));
        }
      } catch {
        // Keep existing locally saved checkout defaults if autofill fails.
      } finally {
        if (isMounted) {
          setIsAutofilling(false);
        }
      }
    }

    autofillCheckoutProfile();

    return () => {
      isMounted = false;
    };
  }, [isLoggedIn, locationValue, normalizedType]);

  useEffect(() => {
    setFormState((current) => {
      const selectedDeliveryAddress = getSelectedAddress(
        deliveryAddresses,
        current.selectedDeliveryAddressId,
      );
      const selectedInvoiceAddress = getSelectedAddress(
        invoiceAddresses,
        current.selectedInvoiceAddressId,
      );

      const nextState = { ...current };
      let hasChanges = false;

      if (!selectedDeliveryAddress && current.selectedDeliveryAddressId) {
        nextState.selectedDeliveryAddressId = "";
        nextState.deliveryAddressLabel = "";
        hasChanges = true;
      }

      if (!selectedInvoiceAddress && current.selectedInvoiceAddressId) {
        nextState.selectedInvoiceAddressId = "";
        nextState.invoiceAddressLabel = "";
        hasChanges = true;
      }

      if (
        selectedDeliveryAddress &&
        !hasMeaningfulAddressValue(current.deliveryAddress) &&
        !hasMeaningfulAddressValue(current.deliveryCity) &&
        !hasMeaningfulAddressValue(current.deliveryPostalCode)
      ) {
        Object.assign(
          nextState,
          buildCheckoutAddressFields("delivery", selectedDeliveryAddress),
        );
        hasChanges = true;
      }

      if (
        selectedInvoiceAddress &&
        !current.invoiceSameAsDelivery &&
        !hasMeaningfulAddressValue(current.invoiceAddress) &&
        !hasMeaningfulAddressValue(current.invoiceCity) &&
        !hasMeaningfulAddressValue(current.invoicePostalCode)
      ) {
        Object.assign(
          nextState,
          buildCheckoutAddressFields("invoice", selectedInvoiceAddress),
        );
        hasChanges = true;
      }

      if (
        !selectedDeliveryAddress &&
        !hasMeaningfulAddressValue(current.deliveryAddress) &&
        !hasMeaningfulAddressValue(current.deliveryCity) &&
        !hasMeaningfulAddressValue(current.deliveryPostalCode)
      ) {
        nextState.deliveryContactName = "";
        nextState.deliveryPhoneNumber = "";
        nextState.deliveryInstructions = "";
        hasChanges = true;
      }

      if (
        !selectedInvoiceAddress &&
        !current.invoiceSameAsDelivery &&
        !hasMeaningfulAddressValue(current.invoiceAddress) &&
        !hasMeaningfulAddressValue(current.invoiceCity) &&
        !hasMeaningfulAddressValue(current.invoicePostalCode)
      ) {
        nextState.invoiceContactName = "";
        nextState.invoicePhoneNumber = "";
        nextState.invoiceInstructions = "";
        hasChanges = true;
      }

      return hasChanges ? nextState : current;
    });
  }, [deliveryAddresses, invoiceAddresses]);

  useEffect(() => {
    carts.forEach(({ vendor, orderSummary }) => {
      writeOrderSummary(vendor, orderSummary);
    });
  }, [carts]);

  const pricingRequestKey = useMemo(
    () =>
      JSON.stringify({
        checkoutType: normalizedType,
        date: formState.date,
        time: formState.time,
        deliveryAddress: formState.deliveryAddress,
        deliveryPostalCode: formState.deliveryPostalCode,
        deliveryCity: formState.deliveryCity,
        carts: carts.map((cart) => ({
          offer: cart.orderSummary.offer,
          vendorId: cart.vendor.id,
          vendorSlug: cart.vendor.slug,
          personCount: cart.orderSummary.personCount,
          tipRate: cart.orderSummary.tipRate,
          customTipAmount: cart.orderSummary.customTipAmount,
          items: cart.orderSummary.items
            .filter((item) => !item?.isAddOn)
            .map((item) => ({
              id: item.id,
              productId: item.productId,
              quantity: item.quantity,
              personCount: item.personCount,
              selectedOptions: item.selectedOptions,
              specialInstructions: item.specialInstructions,
            })),
          addOns: cart.orderSummary.items
            .filter((item) => item?.isAddOn)
            .map((item) => ({
              id: item.id,
              parentMenuItemId: item.parentMenuItemId,
              quantity: item.quantity,
              name: item.name,
            })),
        })),
      }),
    [
      carts,
      formState.date,
      formState.deliveryAddress,
      formState.deliveryCity,
      formState.deliveryPostalCode,
      formState.time,
      normalizedType,
    ],
  );

  useEffect(() => {
    if (!formState.date || !formState.time) return;
    setCarts(current => {
      let changed=false;
      const next=current.map(cart=>{
        const binding=cart.orderSummary.offer;
        if(!binding || offerMatchesCheckout(binding,cart,{...formState,deliveryPostalCode:formState.deliveryPostalCode || binding.postalCode}))return cart;
        changed=true;
        return {...cart,orderSummary:restoreCatalogueSummary(cart.orderSummary)};
      });
      return changed?next:current;
    });
  },[formState.date,formState.time,formState.deliveryPostalCode,pricingRequestKey]);

  useOfferRestoration({carts,setCarts,form:formState,customerId:isLoggedIn?user?.id:null,requestedOfferId:new URLSearchParams(location.search).get('offerRequest')});

  const hasItems = carts.some((cart) => cart.orderSummary.items.length > 0);
  const hasLivePricing = carts.length > 0 && carts.every((cart) => {
    const pricing = cart?.orderSummary?.pricing;
    return pricing && pricing.grandTotal !== undefined && pricing.grandTotal !== null;
  });
  const blockingAvailabilityIssues = useMemo(
    () =>
      carts.flatMap((cart) => {
        const messages = collectAvailabilityMessages(cart?.orderSummary?.availability);
        if (getVendorTotals(cart).pricingMismatch) messages.push(i18n.t("checkout.priceMismatch"));

    if (messages.length === 0 && cart?.orderSummary?.availability?.isValid !== false) {
          return [];
        }

    if (messages.length === 0) messages.push(i18n.t("checkout.unavailable"));

        return messages.map((message) => `${cart.vendor.name}: ${message}`);
      }),
    [carts],
  );
  const checkoutAvailabilityMessage = blockingAvailabilityIssues[0] || "";
  const requiredMinimumPersonCount = useMemo(
    () =>
      carts.reduce(
        (highestMinimum, cart) =>
          Math.max(highestMinimum, getCartMinimumPersonCount(cart)),
        1,
      ),
    [carts],
  );
  const checkoutActionLabel = useMemo(() => {
    if (isSubmittingOrder) {
      return i18n.t("checkout.placingOrder");
    }

    if (!`${formState.date ?? ""}`.trim()) {
      return i18n.t("checkout.selectDeliveryDate");
    }

    if (!`${formState.time ?? ""}`.trim()) {
      return i18n.t("checkout.selectDeliveryTime");
    }

    if (!`${formState.deliveryAddress ?? ""}`.trim()) {
      return i18n.t("checkout.addDeliveryAddress");
    }

    if (!`${formState.deliveryPostalCode ?? ""}`.trim()) {
      return i18n.t("checkout.addDeliveryPostalCode");
    }

    if (!`${formState.deliveryCity ?? ""}`.trim()) {
      return i18n.t("checkout.addDeliveryCity");
    }

    if (isLoadingPricing) {
      return i18n.t("checkout.checkingAvailability");
    }

    if (blockingAvailabilityIssues.length > 0) {
      return checkoutAvailabilityMessage || i18n.t("checkout.unavailable");
    }

    if (!hasLivePricing) {
      return i18n.t("checkout.waitingForLivePricing");
    }

    return i18n.t("checkout.placeOrder");
  }, [
    blockingAvailabilityIssues.length,
    checkoutAvailabilityMessage,
    formState.date,
    formState.deliveryAddress,
    formState.deliveryCity,
    formState.deliveryPostalCode,
    formState.time,
    hasLivePricing,
    isLoadingPricing,
    isSubmittingOrder,
  ]);

  useEffect(() => {
    if (!normalizedType) {
      return;
    }

    if (!hasItems) {
      clearCheckoutFormDraft(normalizedType);
      return;
    }

    writeCheckoutFormDraft(normalizedType, formState);
  }, [formState, hasItems, normalizedType]);

  const totalPersonCount = useMemo(
    () =>
      carts.reduce((highestCount, cart) => {
        const nextCount = Number(cart.orderSummary.personCount ?? 0);
        return Math.max(highestCount, nextCount);
      }, 0) || 20,
    [carts],
  );

  useEffect(() => {
    if (!hasItems) {
      return;
    }

    const normalizedPersonCount = Math.max(
      requiredMinimumPersonCount,
      totalPersonCount,
      1,
    );

    setFormState((current) =>
      Number(current.personCount ?? 0) === normalizedPersonCount
        ? current
        : {
            ...current,
            personCount: normalizedPersonCount,
          },
    );

    setCarts((current) => {
      let hasChanges = false;

      const nextCarts = current.map((cart) => {
        const cartMinimum = getCartMinimumPersonCount(cart);
        const nextPersonCount = Math.max(
          normalizedPersonCount,
          cartMinimum,
          1,
        );

        if (Number(cart?.orderSummary?.personCount ?? 0) === nextPersonCount) {
          return cart;
        }

        hasChanges = true;

        return {
          ...cart,
          orderSummary: {
            ...cart.orderSummary,
            personCount: nextPersonCount,
          },
        };
      });

      return hasChanges ? nextCarts : current;
    });
  }, [hasItems, requiredMinimumPersonCount, totalPersonCount]);

  const availabilityCartKey = JSON.stringify(carts.map(cart => ({ vendorId: cart.vendor?.id, notice: cart.vendor?.minimumOrderNoticeHours ?? cart.vendor?.deliverySettings?.minimumOrderNoticeHours, productIds: (cart.orderSummary?.items || []).map(item => item.productId).filter(Boolean).map(String), products: (cart.orderSummary?.items || []).map(item => ({ minLeadTimeHours: item.minLeadTimeHours, minLeadTimeDays: item.minLeadTimeDays })) })));
  // Fetch live delivery slots when date or cart vendors and products change.
  useEffect(() => {
    const date = formState.date;
    if (!date || !carts.length) {
      setDeliverySlots([]);
      return;
    }

    let isCancelled = false;

    async function loadSlots() {
      setIsLoadingSlots(true);
      try {
        const groups = JSON.parse(availabilityCartKey);
        if (groups.some(group => !group.vendorId)) throw new Error("Missing vendor");
        const slots = await Promise.all(groups.map(group => fetchAvailableDeliverySlots({ vendorId: group.vendorId, date, productIds: group.productIds })));
        const resolvedSlots = applyAdvanceNotice(intersectAvailableSlots(slots), date, carts.map(cart => cart.vendor), carts.flatMap(cart => cart.orderSummary.items));

        if (!isCancelled) {
          setDeliverySlots(resolvedSlots);

          // Clear stale selections when the newly loaded day no longer supports the chosen time.
          if (formState.time) {
            const currentTime = formState.time;
            const matchedSlot = resolvedSlots.find(
              (slot) => currentTime >= slot.start && currentTime <= slot.end,
            );

            if (!matchedSlot || matchedSlot.isFullyBooked) {
              updateField("time", "");
              updateCartField("deliveryTime", "");
            }
          }
        }
      } catch {
        if (!isCancelled) setDeliverySlots([]);
      } finally {
        if (!isCancelled) setIsLoadingSlots(false);
      }
    }

    loadSlots();
    return () => { isCancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formState.date, availabilityCartKey]);

  useEffect(() => {
    if (!formState.invoiceSameAsDelivery) {
      return;
    }

    setFormState((current) => ({
      ...current,
      ...getMirroredInvoiceFields(current),
    }));
  }, [
    formState.deliveryAddress,
    formState.deliveryAddressLabel,
    formState.deliveryAddressLine2,
    formState.deliveryCity,
    formState.deliveryContactName,
    formState.deliveryInstructions,
    formState.deliveryPhoneNumber,
    formState.deliveryPostalCode,
    formState.invoiceSameAsDelivery,
    formState.selectedDeliveryAddressId,
  ]);

  useEffect(() => {
    if (!normalizedType || carts.length === 0) {
      return;
    }

    if (!formState.date || !formState.time || !formState.deliveryAddress) {
      return;
    }

    let isCancelled = false;

    async function loadCheckoutPricing() {
      setIsLoadingPricing(true);
      setPricingError("");
      setCarts((current) =>
        current.map((cart) => ({
          ...cart,
          orderSummary: {
            ...cart.orderSummary,
            availability: null,
          },
        })),
      );

      try {
        const previewResults = await Promise.all(
          carts.map(async (cart) => {
            const preview = await fetchCheckoutPreview({
              cart,
              checkoutType: normalizedType,
              formState,
            });

            return {
              vendorSlug: cart.vendor.slug,
              pricing: preview.pricing || null,
              previewItems: Array.isArray(preview.items) ? preview.items : [],
              pricingCurrency: preview.currency || "NOK",
              availability: preview.availability || null,
            };
          }),
        );

        if (isCancelled) {
          return;
        }

        setCarts((current) =>
          current.map((cart) => {
            const matchedPreview = previewResults.find(
              (preview) => preview.vendorSlug === cart.vendor.slug,
            );

            if (!matchedPreview) {
              return cart;
            }

            return {
              ...cart,
              orderSummary: {
                ...cart.orderSummary,
                pricing: matchedPreview.pricing,
                previewItems: matchedPreview.previewItems,
                pricingCurrency: matchedPreview.pricingCurrency,
                availability: matchedPreview.availability,
              },
            };
          }),
        );
      } catch (error) {
        if (!isCancelled) {
          setPricingError(
            error instanceof Error && error.message
              ? error.message
              : i18n.t("checkout.backendPricingError"),
          );
          setCarts((current) =>
            current.map((cart) => ({
              ...cart,
              orderSummary: {
                ...cart.orderSummary,
                pricing: null,
                previewItems: [],
                pricingCurrency: "NOK",
                availability: null,
              },
            })),
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingPricing(false);
        }
      }
    }

    loadCheckoutPricing();

    return () => {
      isCancelled = true;
    };
  }, [carts.length, normalizedType, pricingRequestKey]);

  useEffect(() => {
    if (!checkoutAvailabilityMessage) {
      return;
    }

    setCheckoutErrorMessage((current) => current || checkoutAvailabilityMessage);
  }, [checkoutAvailabilityMessage]);

  const handleTypeChange = (nextType) => {
    navigate(`/checkout/${nextType}${location.search || ""}`);
  };

  const applySavedAddress = (type, addressId) => {
    const source = type === "delivery" ? deliveryAddresses : invoiceAddresses;
    const selectedAddress = source.find((address) => address.id === addressId);

    if (!selectedAddress) {
      return;
    }

    setFormState((current) => ({
      ...current,
      ...buildCheckoutAddressFields(type, selectedAddress, current[`${type}Address`]),
      ...(type === "delivery" && current.invoiceSameAsDelivery
        ? getMirroredInvoiceFields({
            ...current,
            ...buildCheckoutAddressFields(
              type,
              selectedAddress,
              current[`${type}Address`],
            ),
          })
        : {}),
    }));
  };

  const handleTipChange = (vendorSlug, tipRate, customTipAmount) => {
    setCarts((current) =>
      current.map((cart) =>
        cart.vendor.slug === vendorSlug
          ? {
              ...cart,
              orderSummary: {
                ...cart.orderSummary,
                tipRate,
                customTipAmount:
                  customTipAmount !== undefined
                    ? customTipAmount
                    : cart.orderSummary.customTipAmount,
              },
            }
          : cart,
      ),
    );
  };

  const handleRemoveItem = async (vendorSlug, itemId) => {
    const targetCart = carts.find((cart) => cart.vendor.slug === vendorSlug);
    const itemName = targetCart?.orderSummary.items.find((item) => item.id === itemId)?.name;
    const result = await confirmRemoveItem(itemName);

    if (!result.isConfirmed) {
      return;
    }

    const isLastVendorItem =
      (targetCart?.orderSummary.items?.filter((item) => item.id !== itemId).length ?? 0) === 0;

    if (isLastVendorItem) {
      clearStoredOrderSummary(vendorSlug);
    }

    setCarts((current) =>
      current
        .map((cart) => {
          if (cart.vendor.slug !== vendorSlug) {
            return cart;
          }

          return {
            ...cart,
            orderSummary: {
              ...cart.orderSummary,
              items: cart.orderSummary.items.filter((item) => item.id !== itemId),
            },
          };
        })
        .filter((cart) => cart.orderSummary.items.length > 0),
    );
  };
  const getInlineFieldErrors = () => {
    if (normalizedType !== "corporate") {
      return {};
    }

    const nextErrors = {};

    if (!`${formState.companyName ?? ""}`.trim()) {
      nextErrors.companyName = i18n.t("checkout.companyNameRequired");
    }

    if (!`${formState.organizationNumber ?? ""}`.trim()) {
      nextErrors.organizationNumber = i18n.t("checkout.organizationNumberRequired");
    }

    return nextErrors;
  };
  const handlePlaceOrder = async () => {
    const paymentSupport = await paymentCapabilities(graphqlRequest);
    if (paymentSupport.options && !['CARD','VIPPS','INVOICE'].includes(formState.paymentChoice)) {
      setCheckoutErrorMessage(i18n.t('checkout.choosePaymentMethod', {defaultValue:'Please select a payment method before placing your order.'}));
      document.getElementById('checkout-payment-preferences')?.scrollIntoView({behavior:'smooth',block:'center'});
      document.getElementById('checkout-payment-method')?.focus({preventScroll:true});
      return;
    }
    if (isSubmittingOrder) return;
    const inlineErrors = getInlineFieldErrors();
    setFieldErrors(inlineErrors);

    if (Object.keys(inlineErrors).length > 0) {
      const message = Object.values(inlineErrors).join("\n");
      setCheckoutErrorMessage(message);
      await showAuthErrorAlert(message, i18n.t("checkout.detailsRequiredTitle"));
      return;
    }

    const validationError = validateCheckoutForm({
      formState,
      checkoutType: normalizedType,
      carts,
      t: i18n.t.bind(i18n),
    });

    if (validationError) {
      setCheckoutErrorMessage(validationError);

      if (shouldOpenDeliveryAddressEditor(validationError)) {
        setIsDeliveryAddressEditing(true);
      }

      if (shouldOpenInvoiceAddressEditor(validationError)) {
        if (formState.invoiceSameAsDelivery) {
          setIsDeliveryAddressEditing(true);
        } else {
          setIsInvoiceAddressEditing(true);
        }
      }

      await showAuthErrorAlert(validationError, i18n.t("checkout.detailsRequiredTitle"));
      return;
    }

    if (blockingAvailabilityIssues.length > 0) {
      const message = blockingAvailabilityIssues[0];
      setCheckoutErrorMessage(message);

      if (shouldOpenDeliveryAddressEditor(message)) {
        setIsDeliveryAddressEditing(true);
      }

      if (shouldOpenInvoiceAddressEditor(message)) {
        if (formState.invoiceSameAsDelivery) {
          setIsDeliveryAddressEditing(true);
        } else {
          setIsInvoiceAddressEditing(true);
        }
      }

      await showAuthErrorAlert(
        message,
        i18n.t("checkout.selectedSlotUnavailableTitle"),
      );
      return;
    }

    if (isLoadingSlots || !hasBookableSlot(deliverySlots, formState.time)) {
      const message = i18n.t("checkout.slotUnavailableMessage");
      setCheckoutErrorMessage(message);
      await showAuthErrorAlert(message, i18n.t("checkout.slotUnavailableTitle"));
      return;
    }

    if (isLoadingPricing || !hasLivePricing) {
      const message = i18n.t(isLoadingPricing ? "checkout.updatingTotals" : "checkout.unavailable");
      setCheckoutErrorMessage(message);
      await showAuthErrorAlert(message, i18n.t("checkout.detailsRequiredTitle"));
      return;
    }

    setCheckoutErrorMessage("");

    if (!normalizedType) {
      return;
    }

    if (!isLoggedIn) {
      const result = await promptSignInRequired();
      if (result.isConfirmed || result.isDenied) {
        navigate(result.isConfirmed ? "/signin" : "/signup", { state: { from: location } });
      }
      return;
    }

    setIsSubmittingOrder(true);

    try {
      const placedOrders = await placeCheckoutOrders({
        carts,
        checkoutType: normalizedType,
        formState,
      });

      writePlacedOrderDraft({
        checkoutType: normalizedType,
        carts,
        formState,
        placedOrders,
      });
      clearCheckoutFormDraft(normalizedType);
      if(new URLSearchParams(location.search).has("offerRequest")) carts.forEach(cart=>clearStoredOrderSummary(cart.vendor.slug));
      else clearAllStoredOrderSummaries();
      const successVendorName = carts
        .map((cart) => cart.vendor?.name)
        .filter(Boolean)
        .join(", ");
      if (placedOrders.length === 1) {
        if (placedOrders[0].paymentUrl) {
          try {
            const url = checkoutPaymentUrl(placedOrders[0].paymentUrl);
            window.location.assign(url);
            return;
          } catch {
            // The order exists; use its payment page to recover without placing it again.
          }
        }
        navigate(paymentPagePath(placedOrders[0].orderId));
        return;
      }
      await showOrderPlacedSuccess(successVendorName);
      navigate("/order-confirmed");
    } catch (error) {
      const successfulOrders = error?.successfulOrders ?? [];
      setCheckoutErrorMessage(error.message || i18n.t("checkout.placeOrderFailedMessage"));
      const serverFieldErrors = getCheckoutValidationFieldErrors(error);
      setFieldErrors((current) => ({ ...current, ...serverFieldErrors }));
      if (["deliveryAddress", "deliveryPostalCode", "deliveryCity"].some((field) => serverFieldErrors[field])) {
        setIsDeliveryAddressEditing(true);
      }

      if (successfulOrders.length > 0) {
        const successfulVendorSlugs = new Set(
          successfulOrders.map((order) => order.vendorSlug),
        );

        successfulVendorSlugs.forEach((vendorSlug) => {
          clearStoredOrderSummary(vendorSlug);
        });

        setCarts((current) =>
          current.filter((cart) => !successfulVendorSlugs.has(cart.vendor.slug)),
        );
      }

      await showAuthErrorAlert(
        error instanceof Error
          ? error.message
          : i18n.t("checkout.placeOrderFailedMessage"),
        i18n.t("checkout.placeOrderFailedTitle"),
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  return {
    applySavedAddress,
    carts,
    deliveryAddresses,
    deliverySlots,
    formState,
    fieldErrors,
    handlePlaceOrder,
    handleRemoveItem,
    handleTipChange,
    handleTypeChange,
    hasBlockingAvailabilityIssues: blockingAvailabilityIssues.length > 0,
    hasItems,
    hasLivePricing,
    invoiceAddresses,
    isAutofilling,
    isDeliveryAddressEditing,
    isInvoiceAddressEditing,
    isLoadingSlots,
    isLoadingPricing,
    checkoutActionLabel,
    checkoutAvailabilityMessage,
    checkoutErrorMessage,
    pricingError,
    isSubmittingOrder,
    normalizedType,
    setIsDeliveryAddressEditing,
    setIsInvoiceAddressEditing,
    handleDateChange,
    updateCartField,
    handleAddOnQuantityChange,
    handleStandaloneItemChange,
    updateField,
    requiredMinimumPersonCount,
  };
}
