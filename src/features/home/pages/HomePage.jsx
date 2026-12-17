import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { showNoVendorsAlert } from "../../../utils/alerts";
import { readSavedSettings } from "../../../utils/customerProfileStorage";
import { useBrowseFilters } from "../../../app/context/BrowseFiltersContext";
import { useAuth } from "../../auth";
import { normalizeCategorySelection, parseCategorySearchParams, getCategoryParamValue } from "../../browse/utils/categoryFilters";
import { foodTypeCategories as fallbackFoodTypeCategories, getBrowseFallbackIcon } from "../../browse/data/browseData";
import {
  browseProductsByFoodType,
  fetchFoodTypes,
  fetchBrowseFilterOptions,
} from "../../browse/api/browseTaxonomyService";
import {
  FoodBrowsePreviewSection,
  HeroSection,
  HowItWorksSection,
  ProductShowcaseSection,
  VendorShowcaseSection,
} from "../components";
import { useHomeData } from "../hooks/useHomeData";
import {
  buildActiveCategoryLabel,
  buildCategoryQuery,
  buildHomeSectionTitle,
  buildLocationFilter,
  filterHomePreviewMenuItems,
  filterHomeProducts,
  filterHomeVendors,
  normalizePostalCode,
  normalizeSearchQuery,
} from "../utils/homeCatalog";

function extractAreaName(address) {
  const trimmedAddress = `${address ?? ""}`.trim();

  if (!trimmedAddress) {
    return "";
  }

  const segments = trimmedAddress
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    const lastSegment = segments.at(-1)?.toLowerCase() ?? "";

    if (["norway", "norge"].includes(lastSegment)) {
      return segments.at(-2) ?? trimmedAddress;
    }
  }

  return segments.at(-1) ?? trimmedAddress;
}

function slugifyCategory(value) {
  return `${value ?? ""}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function buildSearchSummaryLabel({ postCode, areaName }) {
  if (postCode) {
    return `postal code ${postCode}`;
  }

  if (areaName) {
    return areaName;
  }

  return "";
}

function isValidPostalCode(postCode) {
  return /^\d{4,5}$/.test(`${postCode ?? ""}`.trim());
}

function removeDuplicateVendors(vendors, excludedVendorIds = new Set()) {
  return vendors.filter((vendor) => !excludedVendorIds.has(vendor.id));
}

export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const {
    attendeeCount,
    deliveryAddress,
    deliveryDate,
    deliveryTime,
    locationValue,
    otherFilters,
    searchQuery,
    selectedDietary,
    selectedOffers,
    selectedPricing,
    selectedRating,
    selectedSort,
    setDeliveryAddress,
    setLocationValue,
  } = useBrowseFilters();
  const [postalCode, setPostalCode] = useState("");
  const [draftDeliveryAddress, setDraftDeliveryAddress] = useState(deliveryAddress);
  const [appliedSearchFilters, setAppliedSearchFilters] = useState({});
  const [categoryParams, setCategoryParams] = useSearchParams();
  const selectedCategory = parseCategorySearchParams(categoryParams);
  const [browseMode, setBrowseMode] = useState("food-type");
  const [occasionCategories, setOccasionCategories] = useState([]);
  function setSelectedCategory(value) {
    const next = new URLSearchParams(categoryParams);
    const category = getCategoryParamValue(value);
    if (category) next.set('category',category); else next.delete('category');
    next.delete('foodTypes'); next.delete('occasions');
    setCategoryParams(next,{replace:true,state:{__restoreScrollY:window.scrollY}});
  }
  const [foodTypeCategories, setFoodTypeCategories] = useState([]);
  const [dietaryOptions, setDietaryOptions] = useState([]);
  const [categoryBrowseProducts, setCategoryBrowseProducts] = useState([]);
  const [searchValidationMessage, setSearchValidationMessage] = useState("");
  const [pendingSearchScroll, setPendingSearchScroll] = useState(false);
  const vendorResultsRef = useRef(null);
  const searchRequestStartedRef = useRef(false);
  const userPostalCodeAppliedRef = useRef(false);
  const {
    searchedVendors,
    popularVendors,
    featuredVendors,
    popularProducts,
    status,
    error,
  } =
    useHomeData(appliedSearchFilters);
  const savedPostalCode = readSavedSettings()?.postCode;
  const userPostalCode = normalizePostalCode(user?.postCode || savedPostalCode);
  const hasUsableUserPostalCode = isValidPostalCode(userPostalCode);
  const normalizedPostalCode = normalizePostalCode(postalCode);
  const normalizedSearchQuery = normalizeSearchQuery(searchQuery);
  const normalizedCategoryFilter = normalizeCategorySelection(selectedCategory);
  const appliedSearchLabel = useMemo(() => {
    if (appliedSearchFilters.postCode) {
      return t("home.postalCodeSummary", {
        postCode: appliedSearchFilters.postCode,
      });
    }

    return buildSearchSummaryLabel(appliedSearchFilters);
  }, [appliedSearchFilters, t]);
  const appliedSearchFiltersKey = JSON.stringify(appliedSearchFilters);
  const activeHomeLocationFilter = buildLocationFilter({
    postalCode: normalizedPostalCode,
    deliveryAddress: draftDeliveryAddress,
    locationValue,
  });
  const menuQuery = buildCategoryQuery(normalizedCategoryFilter);
  const hasValidPostalCode = isValidPostalCode(normalizedPostalCode);
  const activeCategorySlug = Array.isArray(normalizedCategoryFilter)
    ? normalizedCategoryFilter.join(",") || ""
    : normalizedCategoryFilter || "";

  useEffect(() => {
    if (!isLoggedIn || !hasUsableUserPostalCode || userPostalCodeAppliedRef.current) {
      return;
    }

    userPostalCodeAppliedRef.current = true;
    setPostalCode(userPostalCode);
    setDraftDeliveryAddress("");
    setDeliveryAddress("");
    setLocationValue(userPostalCode);
    setAppliedSearchFilters({ postCode: userPostalCode });
    setSearchValidationMessage("");
  }, [
    hasUsableUserPostalCode,
    isLoggedIn,
    setDeliveryAddress,
    setLocationValue,
    userPostalCode,
  ]);


  useEffect(() => {
    if (!isValidPostalCode(normalizedPostalCode)) {
      return;
    }

    if (locationValue === normalizedPostalCode) {
      return;
    }

    setLocationValue(normalizedPostalCode);
  }, [locationValue, normalizedPostalCode, setLocationValue]);
  useEffect(() => {
    if (appliedSearchFilters.postCode || appliedSearchFilters.areaName) {
      return;
    }

    const restoredLocation = `${locationValue ?? ""}`.trim();

    if (!restoredLocation) {
      return;
    }

    const restoredPostalCode = normalizePostalCode(restoredLocation);

    if (isValidPostalCode(restoredPostalCode)) {
      setPostalCode(restoredPostalCode);
      setDraftDeliveryAddress("");
      setAppliedSearchFilters({ postCode: restoredPostalCode });
      return;
    }

    const restoredAreaName = extractAreaName(restoredLocation);

    if (restoredAreaName) {
      setPostalCode("");
      setDraftDeliveryAddress(restoredLocation);
      setAppliedSearchFilters({ areaName: restoredAreaName });
    }
  }, [appliedSearchFilters.areaName, appliedSearchFilters.postCode, locationValue]);

  useEffect(() => {
    let isMounted = true;

    async function loadFoodTypes() {
      try {
        const items = await fetchFoodTypes();

        if (!isMounted) {
          return;
        }

        const mappedFoodTypes = items.map((item) => ({
          id: item.id || "",
          name: item.name || "Category",
          value: item.slug || slugifyCategory(item.name),
          slug: item.slug || slugifyCategory(item.name),
          icon: item.iconUrl || getBrowseFallbackIcon(item.slug || item.name),
        }));

        setFoodTypeCategories(
          mappedFoodTypes.length >= 6
            ? mappedFoodTypes
            : fallbackFoodTypeCategories.map((item) => ({
                ...item,
                value: slugifyCategory(item.name),
                slug: slugifyCategory(item.name),
              })),
        );
      } catch {
        if (isMounted) {
          setFoodTypeCategories(
            fallbackFoodTypeCategories.map((item) => ({
              ...item,
              value: slugifyCategory(item.name),
              slug: slugifyCategory(item.name),
            })),
          );
        }
      }
    }

    loadFoodTypes();
    fetchBrowseFilterOptions().then(options => {
      if (isMounted) { setDietaryOptions(options.dietaryOptions || []); setOccasionCategories((options.occasions || []).map(item => ({ ...item, value: item.slug, icon: item.iconUrl || getBrowseFallbackIcon(item.slug || item.name) }))); }
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadCategoryBrowseProducts() {
      if (!activeCategorySlug) {
        if (isMounted) {
          setCategoryBrowseProducts([]);
        }
        return;
      }

      try {
        const result = await browseProductsByFoodType({
          categorySlugs: activeCategorySlug.split(",").filter(Boolean),
          postCode: appliedSearchFilters.postCode,
          areaName: appliedSearchFilters.areaName,
          search: undefined,
          first: 24,
        });
        if (isMounted) {
          setCategoryBrowseProducts(result.items || []);
        }
      } catch {
        if (isMounted) {
          setCategoryBrowseProducts([]);
        }
      }
    }

    loadCategoryBrowseProducts();

    return () => {
      isMounted = false;
    };
  }, [
    activeCategorySlug,
    appliedSearchFilters.areaName,
    appliedSearchFilters.postCode,
    normalizedSearchQuery,
  ]);

  const activeCategoryLabel = useMemo(() => {
    if (!normalizedCategoryFilter) {
      return null;
    }

    const values = Array.isArray(normalizedCategoryFilter) ? normalizedCategoryFilter : [normalizedCategoryFilter];
    return values.map(value => [...foodTypeCategories, ...occasionCategories].find(item => item.value === value || item.slug === value)?.name || buildActiveCategoryLabel(value)).join(", ");
  }, [foodTypeCategories, occasionCategories, normalizedCategoryFilter]);

  const selectedCategoryChips = (Array.isArray(normalizedCategoryFilter) ? normalizedCategoryFilter : normalizedCategoryFilter ? [normalizedCategoryFilter] : []).map(value => ({
    id: `category-${value}`,
    label: [...foodTypeCategories, ...occasionCategories].find(item => item.value === value || item.slug === value)?.name || buildActiveCategoryLabel(value),
    onRemove: () => setSelectedCategory((Array.isArray(normalizedCategoryFilter) ? normalizedCategoryFilter : [normalizedCategoryFilter]).filter(item => item !== value)),
  }));

  const previewCategories = useMemo(() => {
return [
      ...(browseMode === "occasion" ? occasionCategories : foodTypeCategories).slice(0, 8),
      { name: t("home.more"), value: "__more__" },
    ];
  }, [foodTypeCategories, occasionCategories, browseMode, t]);

  const previewMoreOptions = useMemo(
    () => (browseMode === "occasion" ? occasionCategories : foodTypeCategories).slice(8),
    [foodTypeCategories, occasionCategories, browseMode],
  );

  const scrollToResults = useCallback((behavior = "smooth") => {
    const resultsElement = vendorResultsRef.current;

    if (!resultsElement) {
      return;
    }

    const topOffset = 80;
    const nextScrollTop =
      resultsElement.getBoundingClientRect().top + window.scrollY - topOffset;

    window.scrollTo({
      top: Math.max(0, nextScrollTop),
      behavior,
    });
  }, []);

  const handleHomeSearch = () => {
    const nextPostalCode = normalizePostalCode(postalCode);
    const hasPostalCodeInput = Boolean(nextPostalCode);

    if (hasPostalCodeInput && !isValidPostalCode(nextPostalCode)) {
      setSearchValidationMessage(t("home.postalCodeValidation"));
      return;
    }

    const nextAreaName = nextPostalCode ? "" : extractAreaName(draftDeliveryAddress);
    const nextSearchFilters = {
      postCode: nextPostalCode || undefined,
      areaName: nextAreaName || undefined,
    };
    setSearchValidationMessage("");

    setDeliveryAddress(draftDeliveryAddress.trim());
    setLocationValue(nextPostalCode || nextAreaName);
    setAppliedSearchFilters(nextSearchFilters);
    const nextParams = new URLSearchParams(categoryParams);
    if (nextAreaName) nextParams.set("area", nextAreaName); else nextParams.delete("area");
    if (nextPostalCode) nextParams.set("postCode", nextPostalCode); else nextParams.delete("postCode");
    navigate(`/browse/food-type?${nextParams.toString()}`);
  };

  const sharedFilters = useMemo(
    () => ({
      attendeeCount,
      category: normalizedCategoryFilter,
      deliveryDate,
      deliveryTime,
      // The backend applies the submitted location; draft input must not filter locally.
      locationFilter: '',
      otherFilters,
      searchQuery: normalizedSearchQuery,
      selectedDietary,
      selectedOffers,
      selectedPricing,
      selectedRating,
      selectedSort,
    }),
    [
      activeHomeLocationFilter,
      appliedSearchFilters.postCode,
      appliedSearchFilters.areaName,
      attendeeCount,
      deliveryDate,
      deliveryTime,
      normalizedCategoryFilter,
      normalizedSearchQuery,
      otherFilters,
      selectedDietary,
      selectedOffers,
      selectedPricing,
      selectedRating,
      selectedSort,
    ],
  );
  const filteredMenuItems = useMemo(
    () =>
      filterHomePreviewMenuItems(
        activeCategorySlug ? categoryBrowseProducts : popularProducts,
        sharedFilters,
      ),
    [activeCategorySlug, categoryBrowseProducts, popularProducts, sharedFilters],
  );
  const previewMenuItems = useMemo(
    () => filteredMenuItems.slice(0, 6),
    [filteredMenuItems],
  );

  const filteredPopularVendors = useMemo(
    () => filterHomeVendors(popularVendors, sharedFilters),
    [popularVendors, sharedFilters],
  );
  const filteredSearchedVendors = useMemo(
    () => filterHomeVendors(searchedVendors, sharedFilters),
    [searchedVendors, sharedFilters],
  );
  const filteredFeaturedVendors = useMemo(
    () => filterHomeVendors(featuredVendors, sharedFilters),
    [featuredVendors, sharedFilters],
  );
  const filteredPopularProducts = useMemo(
    () =>
      filterHomeProducts(
        activeCategorySlug ? categoryBrowseProducts : popularProducts,
        sharedFilters,
      ),
    [activeCategorySlug, categoryBrowseProducts, popularProducts, sharedFilters],
  );
  const hasAppliedLocationSearch = Boolean(appliedSearchLabel);
  const availableVendorCount = hasAppliedLocationSearch
    ? filteredSearchedVendors.length
    : filteredPopularVendors.length + filteredFeaturedVendors.length;
  const searchedVendorIds = useMemo(
    () => new Set(filteredSearchedVendors.map((vendor) => vendor.id).filter(Boolean)),
    [filteredSearchedVendors],
  );
  const curatedPopularSearchVendors = useMemo(
    () => removeDuplicateVendors(filteredPopularVendors, searchedVendorIds),
    [filteredPopularVendors, searchedVendorIds],
  );
  const curatedFeaturedSearchVendors = useMemo(
    () => removeDuplicateVendors(filteredFeaturedVendors, searchedVendorIds),
    [filteredFeaturedVendors, searchedVendorIds],
  );

  useEffect(() => {
    if (!pendingSearchScroll) {
      return;
    }

    if (status === "loading") {
      return;
    }

    const timer = setTimeout(() => {
      scrollToResults("smooth");
      setPendingSearchScroll(false);

      if (
        availableVendorCount <= 0 &&
        (appliedSearchFilters.postCode || appliedSearchFilters.areaName)
      ) {
        showNoVendorsAlert(appliedSearchLabel);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [
    appliedSearchFilters.areaName,
    appliedSearchFilters.postCode,
    appliedSearchLabel,
    availableVendorCount,
    pendingSearchScroll,
    scrollToResults,
    status,
  ]);

  const handleClearLocationSearch = () => {
    setPostalCode("");
    setDraftDeliveryAddress("");
    setDeliveryAddress("");
    setLocationValue("");
    setAppliedSearchFilters({});
    setSearchValidationMessage("");
    searchRequestStartedRef.current = false;
    setPendingSearchScroll(false);
  };

  return (
    <div>
      <HeroSection
        deliveryAddress={draftDeliveryAddress}
        onDeliveryAddressChange={setDraftDeliveryAddress}
        onBrowseVendors={() => navigate(`/vendors/all${menuQuery}`)}
        postalCode={postalCode}
        onPostalCodeChange={(value) => {
          setPostalCode(value);

          if (searchValidationMessage && isValidPostalCode(value)) {
            setSearchValidationMessage("");
          }
        }}
        hasValidPostalCode={hasValidPostalCode}
        onSearch={handleHomeSearch}
        searchValidationMessage={searchValidationMessage}
        selectedCategoryChips={selectedCategoryChips}
      />
      <FoodBrowsePreviewSection
        browseMode={browseMode}
        onBrowseModeChange={setBrowseMode}
        categories={previewCategories}
        dietaryOptions={dietaryOptions}
        moreOptions={previewMoreOptions}
        selectedCategory={selectedCategory}
        categoryChips={selectedCategoryChips}
        onCategoryChange={setSelectedCategory}
        previewItems={previewMenuItems}
        totalItems={filteredMenuItems.length}
        activeCategoryLabel={activeCategoryLabel}
        onSeeAllClick={() => navigate(`/browse/food-type?${categoryParams.toString()}`)}
        showPreviewMenu
      />
      <div ref={vendorResultsRef}>
        {status === 'loading' && !filteredSearchedVendors.length && !filteredPopularVendors.length && !filteredFeaturedVendors.length && !filteredPopularProducts.length && <div role="status" className="mx-auto max-w-7xl px-4 py-8 sm:px-8 lg:px-20"><p className="mb-4 text-sm text-[#78695b]">{t('browse.updatingResults')}</p><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(item=><div key={item} aria-hidden="true" className="h-48 animate-pulse rounded-2xl bg-[#f5f0eb]" />)}</div></div>}
        {status === 'failed' && error && !filteredSearchedVendors.length && !filteredPopularVendors.length && !filteredFeaturedVendors.length && !filteredPopularProducts.length && <p role="alert" className="mx-auto max-w-7xl px-4 py-8 text-center text-[#8a5642]">{t('home.loadError',{defaultValue:'We could not load the results. Please refresh the page.'})}</p>}
        {hasAppliedLocationSearch ? (
          <>
            {filteredSearchedVendors.length > 0 ? (
              <VendorShowcaseSection
                title={
                  activeCategoryLabel
                    ? t("home.categoryVendorsServing", {
                        category: activeCategoryLabel,
                        location: appliedSearchLabel,
                      })
                    : t("home.vendorsServing", {
                        location: appliedSearchLabel,
                      })
                }
                vendors={filteredSearchedVendors}
                limit={null}
              />
            ) : null}
            {curatedPopularSearchVendors.length > 0 ? (
              <VendorShowcaseSection
                title={t("home.morePopularNear", {
                  location: appliedSearchLabel,
                })}
                vendors={curatedPopularSearchVendors}
                onSeeAllClick={() => navigate(`/vendors/popular${menuQuery}`)}
              />
            ) : null}
            {curatedFeaturedSearchVendors.length > 0 ? (
              <VendorShowcaseSection
                title={t("home.featuredNear", {
                  location: appliedSearchLabel,
                })}
                vendors={curatedFeaturedSearchVendors}
                onSeeAllClick={() => navigate(`/vendors/featured${menuQuery}`)}
              />
            ) : null}
          </>
        ) : (
          <>
            {filteredPopularVendors.length > 0 ? (
              <VendorShowcaseSection
                title={buildHomeSectionTitle(
                  t("home.popularVendors"),
                  activeCategoryLabel,
                )}
                vendors={filteredPopularVendors}
                onSeeAllClick={() => navigate(`/vendors/popular${menuQuery}`)}
              />
            ) : null}
            {filteredFeaturedVendors.length > 0 ? (
              <VendorShowcaseSection
                title={buildHomeSectionTitle(
                  t("home.featuredVendors"),
                  activeCategoryLabel,
                )}
                vendors={filteredFeaturedVendors}
                onSeeAllClick={() => navigate(`/vendors/featured${menuQuery}`)}
              />
            ) : null}
          </>
        )}
        {filteredPopularProducts.length > 0 ? (
          <ProductShowcaseSection
            title={
              activeCategoryLabel
                ? t("home.products", { category: activeCategoryLabel })
                : hasAppliedLocationSearch
                  ? t("home.popularProductsNear", {
                      location: appliedSearchLabel,
                    })
                  : buildHomeSectionTitle(
                      t("home.popularProducts"),
                      activeCategoryLabel,
                    )
            }
            products={filteredPopularProducts}
            onSeeAllClick={() => navigate(`/browse/food-type?${categoryParams.toString()}`)}
          />
        ) : null}
      </div>
      <HowItWorksSection />
    </div>
  );
}
