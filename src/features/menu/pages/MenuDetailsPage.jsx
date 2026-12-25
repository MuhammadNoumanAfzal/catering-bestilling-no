import RequestOfferButton from '../../offers/RequestOfferButton';
import { resolveReturnNavigation } from "../../../utils/returnNavigation.js";
import {menuPath} from "../utils/menuRoutes.js";
import { useEffect, useMemo, useRef, useState } from "react";
import StandaloneItemControls from "../components/StandaloneItemControls";
import { normalizeStandaloneItem, updateStandaloneItem } from "../utils/standaloneCart.js";
import { FiArrowUp } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  fetchVendorProfileBySlug,
  fetchVendorProfiles,
  getAvailableVendorsForSlot,
  getVendorClosureForDate,
  isVendorDeliverySlotAvailable,
} from "../../vendor";
import {
  clearOtherStoredOrderSummaries,
  readOrderSummary,
  writeOrderSummary,
} from "../../vendor/utils/orderSummaryStorage";
import { useAuth } from "../../auth";
import {
  confirmCartDateChange,
  confirmRemoveItem,
  showAuthErrorAlert,
  showSuccessToast,
  showVendorClosureAlert,
} from "../../../utils/alerts";
import {
  VendorAvailabilityPopup,
  VendorOrderSidebar,
} from "../../vendor/components";
import {
  MenuAddOnsSection,
  MenuDeliveryForm,
  MenuHeroBanner,
  MenuIncludedSection,
  MenuOverviewSection,
} from "../components";
import { useMenuDetails } from "../hooks/useMenuDetails";
import { restorePersonCount } from "../utils/restorePersonCount";
import { useSavedVendorStatus } from "../../vendor/hooks/useSavedVendorStatus";
import { usePostalCodePrompt } from "../../location/PostalCodePromptContext";
import { fetchAvailableDeliverySlots } from "../../checkOut/api";
import { hasBookableSlot } from "../../vendor/services/bookingAvailability";
import { validateOrderSummaryBasics } from "../../order/utils/orderFlowValidation";
import { applyAdvanceNotice } from "../../vendor/services/advanceNotice.js";

function resolveDeliverySlotsForDate(liveSlots) {
  return liveSlots;
}
function resetDerivedOrderSummaryState(summary) {
  if (!summary) {
    return summary;
  }

  return {
    ...summary,
    pricing: null,
    previewItems: [],
    pricingCurrency: "NOK",
    availability: null,
  };
}

export default function MenuDetailsPage() {
  const { t } = useTranslation();
  const { vendorSlug, itemId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn } = useAuth();
  const { requirePostalCodeForMenu } = usePostalCodePrompt();
  const {
    menuItem,
    vendor,
    status,
    isLoading: loading,
    error,
  } = useMenuDetails({ itemId, vendorSlug });
  
  const [orderSummary, setOrderSummary] = useState(null);
  const [selectedQuantity, setSelectedQuantity] = useState("1 order");
  const [standalonePersonCount, setStandalonePersonCount] = useState(1);
  const [selectedRequired, setSelectedRequired] = useState("");
  const [selectedOptional, setSelectedOptional] = useState({});
  const [vendorNote, setVendorNote] = useState("");
  const [isAvailabilityPopupDismissed, setIsAvailabilityPopupDismissed] =
    useState(false);
  const [vendorOptions, setVendorOptions] = useState([]);
  const [deliverySlots, setDeliverySlots] = useState([]);
  const [slotRetryVersion, setSlotRetryVersion] = useState(0);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const addToCartPendingRef = useRef(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotAccessState, setSlotAccessState] = useState({
    requiresAuth: false,
    message: "",
  });
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const addOnsSliderRef = useRef(null);
  const lastClosureAlertKeyRef = useRef("");
  const lastSlotAuthPromptKeyRef = useRef("");
  const { isSaved, toggle: toggleSavedState } = useSavedVendorStatus(vendor);
  const minimumPersons = menuItem?.serves ?? 1;
  const bookingProducts = useMemo(() => [...(orderSummary?.items || []).filter(item => item.productId), ...(menuItem ? [menuItem] : [])], [orderSummary?.items, menuItem]);
  const bookingProductIds = JSON.stringify([...new Set(bookingProducts.map(item => item.productId || item.id).filter(Boolean).map(String))]);
  const isStandalone = menuItem?.addOnType === "INDEPENDENT";
  useEffect(()=>{
    if(status !== "succeeded" || !vendor || !menuItem || String(menuItem.id)!==String(itemId))return;
    const path=menuPath(vendor.slug||vendorSlug,menuItem);
    if(path)navigate({pathname:path,search:location.search,hash:location.hash},{replace:true,state:location.state});
  },[status,vendor,menuItem,itemId,vendorSlug,navigate,location.search,location.hash,location.state]);
  const selectedPersonCount = isStandalone ? standalonePersonCount : orderSummary?.personCount;
  const sidebarMinimumPersons = Math.max(isStandalone ? 1 : minimumPersons,
    ...(orderSummary?.items || []).filter((item) => !item.isAddOn && item.addOnType !== "INDEPENDENT")
      .map((item) => Number(item.minimumGuests ?? item.serves) || 1));
  const baseItemPricingType = menuItem?.modal?.pricingType ?? menuItem?.pricingType ?? "per-person";
  const baseItemPrice = Number(menuItem?.price ?? 0);
  const baseItemUnitPrice = Number(
    menuItem?.modal?.unitPrice ?? menuItem?.modal?.pricePerPerson ?? 0,
  );

  useEffect(() => {
    if (!vendor || !menuItem) {
      return;
    }

    const storedSummary = readOrderSummary(vendor);

    setOrderSummary(
      resetDerivedOrderSummaryState({
        ...storedSummary,
        personCount: restorePersonCount(storedSummary, isStandalone ? 1 : minimumPersons),
      }),
    );
    setVendorNote(`${storedSummary.vendorNote ?? ""}`);
    const storedProduct = storedSummary.items?.find((item) => item.productId === menuItem.id && !item.isAddOn);
    setStandalonePersonCount(Math.max(minimumPersons, Number(storedProduct?.personCount) || minimumPersons));
    setSelectedQuantity(isStandalone ? String(menuItem.pricingType === "per-person" ? 1 : storedProduct?.quantity || 1) : menuItem.modal.quantityOptions[0] ?? "1 order");
    setSelectedRequired(menuItem.modal.requiredSelection?.options?.[0] ?? "");
    setSelectedOptional(
      (storedSummary.items || []).reduce((accumulator, item) => {
        if (
          item?.isAddOn &&
          item?.parentMenuItemId === menuItem.id &&
          item?.addOnKey &&
          Number(item?.quantity) > 0
        ) {
          accumulator[item.addOnKey] = Number(item.quantity);
        }

        return accumulator;
      }, {}),
    );
    setIsAvailabilityPopupDismissed(false);
  }, [menuItem, minimumPersons, vendor, isStandalone]);

  useEffect(() => {
    let isMounted = true;

    async function loadVendorOptions() {
      if (!vendor || !orderSummary) {
        return;
      }

      const isAvailabilityBlocked = !isVendorDeliverySlotAvailable(
        vendor,
        orderSummary.deliveryDate,
        orderSummary.deliveryTime,
      );

      if (!isAvailabilityBlocked) {
        if (isMounted) {
          setVendorOptions([]);
        }
        return;
      }

      try {
        const nextVendors = await fetchVendorProfiles();

        if (isMounted) {
          setVendorOptions(nextVendors);
        }
      } catch {
        if (isMounted) {
          setVendorOptions([]);
        }
      }
    }

    loadVendorOptions();

    return () => {
      isMounted = false;
    };
  }, [orderSummary, vendor]);

  useEffect(() => {
    if (!vendor || !orderSummary) {
      return;
    }

    writeOrderSummary(vendor, orderSummary);
  }, [orderSummary, vendor]);

  useEffect(() => {
    function handleScroll() {
      setShowScrollToTop(window.scrollY > 480);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    const date = `${orderSummary?.deliveryDate ?? ""}`.trim();
    const vendorId = vendor?.id;

    if (!date || !vendorId) {
      setDeliverySlots([]);
      setSlotAccessState({ requiresAuth: false, message: "" });
      lastSlotAuthPromptKeyRef.current = "";
      return;
    }
    let isCancelled = false;

    async function loadSlots() {
      setIsLoadingSlots(true);
      setDeliverySlots([]);
      setSlotAccessState({ requiresAuth: false, message: "" });

      try {
        const nextSlots = await fetchAvailableDeliverySlots({
          vendorId,
          date,
          productIds: JSON.parse(bookingProductIds),
        });
        let latestVendor = null;
        let didRefreshVendor = false;

        const filteredLiveSlots = applyAdvanceNotice(resolveDeliverySlotsForDate(nextSlots, vendor, date), date, [vendor], bookingProducts);

        if (filteredLiveSlots.length === 0 && vendorSlug) {
          try {
            latestVendor = await fetchVendorProfileBySlug(vendorSlug);
            didRefreshVendor = Boolean(latestVendor?.id);
          } catch {
            latestVendor = null;
            didRefreshVendor = false;
          }
        }

        const slotVendor = latestVendor || vendor;
        const refreshedFilteredLiveSlots =
          latestVendor && filteredLiveSlots.length === 0
            ? applyAdvanceNotice(resolveDeliverySlotsForDate(nextSlots, latestVendor, date), date, [latestVendor], bookingProducts)
            : filteredLiveSlots;
        const resolvedSlots = refreshedFilteredLiveSlots;

        if (isCancelled) {
          return;
        }

        setDeliverySlots(resolvedSlots);

        const matchedClosure =
          resolvedSlots.length === 0 && didRefreshVendor
            ? getVendorClosureForDate(slotVendor, date)
            : null;
        const closureAlertKey = matchedClosure
          ? `${slotVendor?.id || slotVendor?.slug || "vendor"}:${date}:${matchedClosure.id}`
          : "";

        if (
          matchedClosure &&
          resolvedSlots.length === 0 &&
          lastClosureAlertKeyRef.current !== closureAlertKey
        ) {
          lastClosureAlertKeyRef.current = closureAlertKey;
          showVendorClosureAlert({
            vendorName: slotVendor?.name || vendor?.name,
            selectedDate: date,
            closureReason: matchedClosure.reason,
            closureStartDate: matchedClosure.startDate,
            closureEndDate: matchedClosure.endDate,
          });
        }

        if (!matchedClosure || resolvedSlots.length > 0) {
          lastClosureAlertKeyRef.current = "";
        }

        if (orderSummary?.deliveryTime) {
          const matchesExistingSlot = resolvedSlots.some(
            (slot) =>
              !slot.isFullyBooked &&
              orderSummary.deliveryTime >= slot.start &&
              orderSummary.deliveryTime <= slot.end,
          );

          if (!matchesExistingSlot) {
            setOrderSummary((current) => ({
              ...current,
              deliveryTime: "",
            }));
          }
        }
      } catch (error) {
        if (!isCancelled) {
          setDeliverySlots([]);
          setSlotAccessState({
            requiresAuth: error?.code === "AUTH_REQUIRED",
            message: error?.code === "AUTH_REQUIRED" ? t("menu.signInForSlots") : t("menu.availabilityCheckFailed"),
          });
          setOrderSummary((current) => ({ ...current, deliveryTime: "" }));
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingSlots(false);
        }
      }
    }

    loadSlots();

    return () => {
      isCancelled = true;
    };
  }, [
    isLoggedIn,
    slotRetryVersion,
    location,
    navigate,
    orderSummary?.deliveryDate,
    orderSummary?.deliveryTime,
    vendor?.id,
    vendorSlug,
    bookingProductIds,
  ]);

  const addOnItems = useMemo(() => {
    if (!menuItem || !vendor) {
      return [];
    }

    return menuItem.modal.optionalSelections.flatMap((group, groupIndex) =>
      group.options.map((option, optionIndex) => ({
        ...option,
        id: `${group.title}-${option.label}`,
        image:
          option.image ||
          (optionIndex % 2 === 0
            ? vendor.banner
            : vendor.heroSideImage ?? menuItem.image),
        groupTitle: group.title,
        order: groupIndex,
      })),
    );
  }, [menuItem, vendor]);

  const buildAddOnLineItem = (matchedOption, quantity, key) => ({
    id: `addon-${menuItem.id}-${key}`,
    productId: matchedOption.productId ?? matchedOption.id,
    addOnKey: key,
    parentMenuItemId: menuItem.id,
    name: matchedOption.label,
    quantity,
    serves: quantity,
    totalServes: quantity,
    unitPrice: Number(matchedOption.price),
    price: Number(matchedOption.price) * quantity,
    pricingType: "fixed",
    isAddOn: true,
    details: [`Qty: ${quantity}`, "Add-on item"],
  });

  const includedMenuItems = useMemo(() => {
    if (!menuItem || !menuItem.menuItems) {
      return [];
    }

    return menuItem.menuItems.map((item) => {
      const allergenLabels = (item.allergens || [])
        .map((allergen) =>
          typeof allergen === "string" ? allergen : allergen?.name,
        )
        .filter(Boolean)
        .join(", ");

      return {
        label: item.title || item.name,
        description: item.description || "",
        allergens: allergenLabels,
        image: item.imageUrl || item.image || menuItem.image || vendor.banner,
      };
    });
  }, [menuItem, vendor]);

  const vendorAvailableForSelection = !orderSummary?.deliveryDate ||
    (!isLoadingSlots && hasBookableSlot(deliverySlots, orderSummary?.deliveryTime));
  const hasDeliverySchedule = Boolean(
    vendor?.availability?.delivery?.days?.length ||
      vendor?.availability?.delivery?.slots?.length,
  );
  const hasNoSlotsForSelectedDate =
    Boolean(orderSummary?.deliveryDate) &&
    !isLoadingSlots &&
    !deliverySlots.some((slot) => !slot.isFullyBooked && Number(slot.remainingCapacity ?? 9999) > 0);
  const isOrderableForSelection =
    vendorAvailableForSelection &&
    !hasNoSlotsForSelectedDate;
  const hasMainDishInCart = Boolean(
    orderSummary?.items?.some(
      (item) => !item?.isAddOn && item?.productId === menuItem?.id,
    ),
  );

  function changeStandaloneCartItem(id, changes) {
    const original = orderSummary?.items.find((item) => item.id === id);
    if (!original || original.isAddOn) return;
    const next = normalizeStandaloneItem({ ...original, ...changes });
    if (original.productId === menuItem.id) {
      if (original.addOnType === "INDEPENDENT") {
        setStandalonePersonCount(next.personCount);
      }
      setSelectedQuantity(String(next.quantity));
    }
    setOrderSummary((current) => updateStandaloneItem(current, id, changes));
  }

  function changeStandaloneSelection(changes) {
    const next = normalizeStandaloneItem({ addOnType: "INDEPENDENT", pricingType: baseItemPricingType,
      minimumGuests: minimumPersons, personCount: standalonePersonCount, quantity: Number.parseInt(selectedQuantity, 10) || 1, ...changes });
    setStandalonePersonCount(next.personCount);
    setSelectedQuantity(String(next.quantity));
    const line = orderSummary?.items.find((item) => item.productId === menuItem.id && item.addOnType === "INDEPENDENT");
    if (line) setOrderSummary((current) => updateStandaloneItem(current, line.id, { ...changes, minimumGuests: minimumPersons }));
  }

  if (loading) {
    const preview=location.state?.catalogPreview?.path===location.pathname?location.state.catalogPreview:null;
    return (
      <div role="status" aria-label="Loading" className="mx-auto min-h-[60vh] max-w-6xl animate-pulse px-5 py-8">
        <div className="grid gap-6 md:grid-cols-2">{preview?.image?<img src={preview.image} alt="" className="h-72 w-full rounded-2xl object-cover" decoding="async"/>:<div className="h-72 rounded-2xl bg-[#f2ebe5]"/>}<div>{preview?.name?<h1 className="text-2xl font-semibold">{preview.name}</h1>:<div className="h-8 w-3/4 rounded bg-[#f2ebe5]"/>}{preview?.price&&<p className="mt-3 font-semibold">{preview.price}</p>}<div className="mt-5 h-24 rounded-xl bg-[#f2ebe5]"/></div></div>
      </div>
    );
  }

  if (error || !vendor || !menuItem) {
    return <Navigate to={vendor ? `/vendor/${vendor.slug}` : "/"} replace />;
  }

  if (!orderSummary) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#fffaf6]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#cf6e38] border-t-transparent"></div>
      </div>
    );
  }

  const updateOptionalQuantity = (groupTitle, optionLabel, delta) => {
    if (delta > 0 && !hasMainDishInCart) {
      showAuthErrorAlert(
        t("menu.unavailableAddonBody"),
        t("menu.unavailableAddonTitle"),
      );
      return;
    }

    if (delta > 0) {
      showSuccessToast(t("menu.addonAdded", { name: optionLabel }));
    }

    setSelectedOptional((current) => {
      const key = `${groupTitle}:${optionLabel}`;
      const nextValue = Math.max(0, (current[key] ?? 0) + delta);

      setOrderSummary((currentSummary) => {
        if (!currentSummary) {
          return currentSummary;
        }

        const matchedOption = addOnItems.find(
          (option) => `${option.groupTitle}:${option.label}` === key,
        );

        if (!matchedOption) {
          return currentSummary;
        }

        const remainingItems = currentSummary.items.filter(
          (item) =>
            !(
              item?.isAddOn &&
              item?.parentMenuItemId === menuItem.id &&
              item?.addOnKey === key
            ),
        );

        if (nextValue === 0) {
          return resetDerivedOrderSummaryState({
            ...currentSummary,
            items: remainingItems,
          });
        }

        return resetDerivedOrderSummaryState({
          ...currentSummary,
          items: [...remainingItems, buildAddOnLineItem(matchedOption, nextValue, key)],
        });
      });

      if (nextValue === 0) {
        const { [key]: _removed, ...remaining } = current;
        return remaining;
      }

      return {
        ...current,
        [key]: nextValue,
      };
    });
  };

  const continueAddToCart = async () => {
    if (addToCartPendingRef.current || hasMainDishInCart) return;
    addToCartPendingRef.current = true;
    setIsAddingToCart(true);
    try {
    if (isLoadingSlots || !isOrderableForSelection) {
      await showAuthErrorAlert(t("checkout.slotUnavailableMessage"), t("checkout.slotUnavailableTitle"));
      return;
    }
    if (
      !vendorAvailableForSelection
    ) {
      await showAuthErrorAlert(
        t("menu.unavailableForSelectedTime"),
        t("menu.unavailableForSelectedTimeTitle"),
      );
      return;
    }

    const validationError = validateOrderSummaryBasics({
      deliveryDate: orderSummary.deliveryDate,
      deliveryTime: orderSummary.deliveryTime,
      deliveryAddress: orderSummary.deliveryAddress,
      personCount: selectedPersonCount,
      minimumPersons,
      t,
    });

    if (validationError) {
      await showAuthErrorAlert(validationError, t("menu.orderDetailsRequired"));
      return;
    }

    {
      let slots;
      try {
        slots = await fetchAvailableDeliverySlots({ vendorId: vendor.id, date: orderSummary.deliveryDate, productIds: JSON.parse(bookingProductIds) });
      } catch {
        await showAuthErrorAlert(t("checkout.slotUnavailableMessage"), t("checkout.slotUnavailableTitle"));
        return;
      }
      slots = applyAdvanceNotice(slots, orderSummary.deliveryDate, [vendor], bookingProducts);
      if (!hasBookableSlot(slots, orderSummary.deliveryTime)) {
        setDeliverySlots(slots);
        setOrderSummary((current) => ({ ...current, deliveryTime: "" }));
        await showAuthErrorAlert(t("checkout.slotUnavailableMessage"), t("checkout.slotUnavailableTitle"));
        return;
      }
    }

    const quantityCount = isStandalone && baseItemPricingType === "per-person" ? 1 : Math.max(isStandalone ? 1 : menuItem.minimumQuantity || 1, Number.parseInt(selectedQuantity, 10) || 1);
    const totalServes = menuItem.serves * quantityCount;
      const itemName = menuItem.modal?.heading ?? menuItem.title ?? t("menu.item");
    const linePrice =
      baseItemPrice > 0
        ? baseItemPrice * quantityCount
        : baseItemUnitPrice * quantityCount;
    const normalizedVendorNote = vendorNote.trim();
    const selectedOptions = {};
    const syncedAddOnItems = Object.entries(selectedOptional)
      .filter(([, quantity]) => quantity > 0)
      .map(([key, quantity]) => {
        const matchedOption = addOnItems.find(
          (option) => `${option.groupTitle}:${option.label}` === key,
        );

        if (!matchedOption) {
          return null;
        }

        return buildAddOnLineItem(matchedOption, quantity, key);
      })
      .filter(Boolean);

    if (selectedRequired) {
      const requiredSelectionLabel =
        menuItem.modal?.requiredSelection?.title || "Selection";
      selectedOptions[requiredSelectionLabel] = selectedRequired;
    }

    const summaryItem = {
      id: `${menuItem.id}-${Date.now()}`,
      productId: menuItem.id,
      minLeadTimeDays: menuItem.minLeadTimeDays,
      minLeadTimeHours: menuItem.minLeadTimeHours,
      addOnType: menuItem.addOnType,
      minimumGuests: minimumPersons,
      personCount: Math.max(
        minimumPersons,
        Number(isStandalone ? standalonePersonCount : selectedPersonCount) || minimumPersons,
      ),
      name: itemName,
      quantity: quantityCount,
      serves: menuItem.serves,
      totalServes,
      unitPrice: baseItemUnitPrice,
      price: baseItemPricingType === "fixed" ? linePrice : 0,
      pricingType: baseItemPricingType,
      selectedOptions,
      specialInstructions: normalizedVendorNote,
      details: [
        selectedRequired,
        normalizedVendorNote ? t("menu.note", { note: normalizedVendorNote }) : null,
      ].filter(Boolean),
    };

    clearOtherStoredOrderSummaries(vendor.slug);

    setOrderSummary((current) => ({
      ...resetDerivedOrderSummaryState(current),
      personCount: Math.max(
        isStandalone ? 1 : minimumPersons,
        Number(current.personCount ?? (isStandalone ? 1 : minimumPersons)),
      ),
      items: [
        summaryItem,
        ...syncedAddOnItems,
        ...current.items.filter(
          (item) =>
            !(
              (item?.productId === menuItem.id && !item?.isAddOn) ||
              (item?.isAddOn && item?.parentMenuItemId === menuItem.id)
            ),
        ),
      ],
    }));

    showSuccessToast(t("menu.addedToCart", { name: itemName }));
    } finally {
      addToCartPendingRef.current = false;
      setIsAddingToCart(false);
    }
  };

  const handleDeliveryDateChange = async (deliveryDate) => {
    if (
      orderSummary?.items?.length > 0 &&
      orderSummary?.deliveryDate &&
      deliveryDate &&
      deliveryDate !== orderSummary.deliveryDate
    ) {
      const confirmed = await confirmCartDateChange(orderSummary.deliveryDate, deliveryDate);
      if (!confirmed) {
        return;
      }
    }
    setOrderSummary((current) => resetDerivedOrderSummaryState({
      ...current,
      deliveryDate,
      deliveryTime: "",
    }));
  };

  const showAvailabilityPopup = Boolean(orderSummary.deliveryDate && orderSummary.deliveryTime) &&
    !isLoadingSlots && !slotAccessState.message && !vendorAvailableForSelection;
  const availableRestaurants = getAvailableVendorsForSlot(
    vendorOptions,
    orderSummary.deliveryDate,
    orderSummary.deliveryTime,
    vendor.slug,
  );

  const handleAddToCart = () => {
    if (addToCartPendingRef.current || hasMainDishInCart) return;
    requirePostalCodeForMenu({
      vendor,
      mode: "addToCart",
      onAvailable: continueAddToCart,
    });
  };
  const scrollAddOns = (direction) => {
    if (!addOnsSliderRef.current) {
      return;
    }

    const slider = addOnsSliderRef.current;
    const scrollAmount = Math.max(slider.clientWidth * 0.8, 220);

    slider.scrollBy({
      left: direction * scrollAmount,
      behavior: "smooth",
    });
  };

  const handleSaveToggle = async () => {
    try {
      const nextSavedState = await toggleSavedState();
      showSuccessToast(
        nextSavedState
          ? t("menu.savedSuccess", { name: vendor.name })
          : t("menu.removedSaved", { name: vendor.name }),
      );
    } catch (saveError) {
      await showAuthErrorAlert(
        saveError.message || t("menu.saveFailedMessage"),
        t("menu.saveFailed"),
      );
    }
  };

  const returnNavigation = resolveReturnNavigation(location.state, `/vendor/${vendor?.slug || vendorSlug}`);
  const handleScrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <section className="menu-detail-page relative overflow-hidden px-4 py-5 md:px-6 lg:overflow-visible lg:px-8">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,rgba(255,236,224,0.9),transparent_28%),radial-gradient(circle_at_top_right,rgba(244,229,215,0.82),transparent_32%),linear-gradient(180deg,#fff9f4_0%,#fffdfb_38%,#f8f1ea_100%)]" />
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[34px] border border-[#ddd3c8] bg-[#fffaf6] shadow-[0_24px_56px_rgba(55,34,19,0.09)] lg:overflow-visible">
        <MenuHeroBanner
          vendorSlug={vendor.slug}
          backTo={returnNavigation.to}
          backState={returnNavigation.state}
          image={menuItem.image}
          title={menuItem.modal.heading}
          isSaved={isSaved}
          onSaveToggle={handleSaveToggle}
        />

        <div className="grid lg:items-start lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 border-r border-[#e7dfd6] bg-white">
            <div className="space-y-6 p-4 sm:p-5 lg:p-6">
              <MenuOverviewSection vendor={vendor} menuItem={menuItem} />
              {menuItem.addOnType !== "INDEPENDENT" && <MenuIncludedSection
                vendorSlug={vendor.slug}
                menuItem={menuItem}
                includedMenuItems={includedMenuItems}
              />}
              {isStandalone && baseItemPricingType === "fixed" && <div className="max-w-sm"><StandaloneItemControls
                item={{ pricingType: baseItemPricingType, personCount: standalonePersonCount, minimumGuests: minimumPersons, quantity: Number.parseInt(selectedQuantity, 10) || 1 }}
                showGuests={false} onChange={changeStandaloneSelection} disabled={isAddingToCart} /></div>}
              <MenuDeliveryForm
                offerAction={<RequestOfferButton vendor={vendor} menu={menuItem}
                  summary={{...orderSummary,personCount:Number(selectedPersonCount)||minimumPersons}}
                  eligible={baseItemPricingType !== "fixed" && isOrderableForSelection && !isLoadingSlots && !slotAccessState.requiresAuth && (Number.parseInt(selectedQuantity,10)||1)===1}
                  items={[{productId:String(menuItem.id),quantity:1,
                    selectedOptions:selectedRequired?{[menuItem.modal?.requiredSelection?.title||"Selection"]:selectedRequired}:{},
                    selectedAddons:Object.entries(selectedOptional).filter(([,count])=>count>0).map(([key,quantity])=>{
                      const option=addOnItems.find(entry=>`${entry.groupTitle}:${entry.label}`===key);
                      return {productId:String(option?.productId || option?.id || ""),quantity};
                    })}]} />}
                isInCart={hasMainDishInCart}
                isAddingToCart={isAddingToCart}
                isVendorAvailable={isOrderableForSelection}
                vendor={vendor}
                bookingProducts={bookingProducts}
                orderSummary={isStandalone ? { ...orderSummary, personCount: standalonePersonCount } : orderSummary}
                vendorNote={vendorNote}
                deliverySlots={deliverySlots}
                isLoadingSlots={isLoadingSlots}
                hasDeliverySchedule={hasDeliverySchedule}
                slotAccessRequiresAuth={slotAccessState.requiresAuth}
                slotAccessMessage={slotAccessState.message}
                onRetrySlots={() => setSlotRetryVersion((version) => version + 1)}
                onDeliveryDateChange={handleDeliveryDateChange}
                onDeliveryTimeChange={(deliveryTime) =>
                  setOrderSummary((current) =>
                    resetDerivedOrderSummaryState({
                      ...current,
                      deliveryTime,
                    }),
                  )
                }
                onPersonCountChange={(personCount) => {
                  if (isStandalone) {
                    changeStandaloneSelection({ personCount });
                    return;
                  }
                  setOrderSummary((current) => resetDerivedOrderSummaryState({
                    ...current,
                    personCount: Math.max(minimumPersons, personCount),
                  }));
                }}
                onDeliveryAddressChange={(deliveryAddress) =>
                  setOrderSummary((current) =>
                    resetDerivedOrderSummaryState({
                      ...current,
                      deliveryAddress,
                    }),
                  )
                }
                minimumPersons={minimumPersons}
                onVendorNoteChange={(nextVendorNote) => {
                  setVendorNote(nextVendorNote);
                  setOrderSummary((current) => resetDerivedOrderSummaryState({
                    ...current,
                    vendorNote: nextVendorNote,
                  }));
                }}
                onAddToCart={handleAddToCart}
              />
              {addOnItems.length > 0 ? (
                <MenuAddOnsSection
                  addOnsSliderRef={addOnsSliderRef}
                  addOnItems={addOnItems}
                  hasMainDishInCart={hasMainDishInCart}
                  selectedOptional={selectedOptional}
                  onScroll={scrollAddOns}
                  onUpdateOptionalQuantity={updateOptionalQuantity}
                />
              ) : null}
            </div>
          </div>

          <div className="bg-[linear-gradient(180deg,#fff9f4_0%,#fff6ef_100%)] lg:sticky lg:top-[92px] lg:self-start">
            <div className="p-4 sm:p-5 lg:p-6">
              <div className="mb-4 rounded-[24px] border border-[#eadfd5] bg-white/90 p-4 shadow-[0_14px_34px_rgba(55,34,19,0.05)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b37a59]">
                  {t("menu.orderSummary")}
                </p>
                <h2 className="mt-2 text-[22px] font-semibold text-[#1c1713]">
                  {t("menu.reviewBeforeCheckout")}
                </h2>
                <p className="mt-2 text-[14px] leading-6 text-[#6b5d53]">
                  {t("menu.summaryDescription")}
                </p>
              </div>

              <VendorOrderSidebar
            onStandaloneItemChange={changeStandaloneCartItem}
            vendor={vendor}
            orderSummary={orderSummary}
            isVendorAvailable={isOrderableForSelection}
            onRemoveItem={async (itemKey) => {
              const itemName = orderSummary.items.find((item) => item.id === itemKey)?.name;
              const result = await confirmRemoveItem(itemName);

              if (!result.isConfirmed) {
                return;
              }

              setOrderSummary((current) => {
                return resetDerivedOrderSummaryState({
                  ...current,
                  items: current.items.filter((item) => item.id !== itemKey),
                });
              });
            }}
            onTipChange={(tipRate, customTipAmount) =>
              setOrderSummary((current) => resetDerivedOrderSummaryState({
                ...current,
                tipRate,
                customTipAmount:
                  customTipAmount !== undefined
                    ? customTipAmount
                    : current.customTipAmount,
              }))
            }
            onDeliveryDateChange={(deliveryDate) =>
              setOrderSummary((current) =>
                resetDerivedOrderSummaryState({
                  ...current,
                  deliveryDate,
                }),
              )
            }
            onDeliveryTimeChange={(deliveryTime) =>
              setOrderSummary((current) =>
                resetDerivedOrderSummaryState({
                  ...current,
                  deliveryTime,
                }),
              )
            }
            onPersonCountChange={(personCount) =>
              setOrderSummary((current) => resetDerivedOrderSummaryState({
                ...current,
                personCount: Math.max(sidebarMinimumPersons, personCount),
              }))
            }
            onDeliveryAddressChange={(deliveryAddress) =>
              setOrderSummary((current) =>
                resetDerivedOrderSummaryState({
                  ...current,
                  deliveryAddress,
                }),
              )
            }
            onInvoiceAddressChange={(invoiceAddress) =>
              setOrderSummary((current) =>
                resetDerivedOrderSummaryState({
                  ...current,
                  invoiceAddress,
                }),
              )
            }
            minimumPersons={sidebarMinimumPersons}
              />
            </div>
          </div>
        </div>

      </div>

      {showAvailabilityPopup && !isAvailabilityPopupDismissed ? (
        <VendorAvailabilityPopup
          availability={vendor.availability}
          availableRestaurants={availableRestaurants}
          onClose={() => setIsAvailabilityPopupDismissed(true)}
        />
      ) : null}

      {showScrollToTop ? (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label={t("menu.scrollToTop")}
          className="fixed bottom-6 right-6 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#cf6e38]/20 bg-[#cf6e38] text-white shadow-[0_18px_36px_rgba(207,110,56,0.28)] transition hover:bg-[#bb602d]"
        >
          <FiArrowUp className="text-[20px]" />
        </button>
      ) : null}
    </section>
  );
}
