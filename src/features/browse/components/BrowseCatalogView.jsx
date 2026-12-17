import {BROWSE_PAGE_SIZE} from "../utils/browsePagination.js";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { useBrowseFilters } from "../../../app/context/BrowseFiltersContext";
import BrowseTabs from "./BrowseTabs";
import BrowseCategoryStrip from "../../../components/shared/BrowseCategoryStrip";
import BrowseFilterBar from "../../../components/shared/BrowseFilterBar";
import BrowseMenuSection from "./BrowseMenuSection";
import {
  filterItemsByVendorLocation,
  isVendorDeliverySlotAvailable,
} from "../../vendor";
import {
  formatCategoryLabel,
  getCategoryParamValue,
  matchesCategorySelection,
  parseCategorySearchParams,
} from "../utils/categoryFilters";
import {
  matchesDietaryFilter,
  matchesOfferFilter,
  matchesOtherFilters,
  matchesPricingFilter,
  matchesRatingFilter,
  sortCatalogItems,
} from "../utils/catalogFilters";

const ITEMS_PER_PAGE = BROWSE_PAGE_SIZE;

function BrowsePageLoader() {
  const { t } = useTranslation();

  return (
    <section className="w-full px-4 py-8 sm:px-6 sm:py-10 md:px-20 md:py-12">
      <div className="mx-auto flex min-h-[48vh] w-full max-w-7xl items-center justify-center">
        <div className="relative flex w-full max-w-xl flex-col items-center overflow-hidden rounded-[32px] border border-[#eadfd7] bg-[linear-gradient(145deg,#fffaf6_0%,#fff2ea_52%,#fffdfb_100%)] px-8 py-14 text-center shadow-[0_24px_60px_rgba(35,22,12,0.12)]">
          <div className="absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(207,110,56,0.38),transparent)]" />
          <div className="relative flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 animate-ping rounded-full bg-[#cf6e38]/10" />
            <div className="absolute inset-[10px] rounded-full border border-[#cf6e38]/20" />
            <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#f2d7c8] border-t-[#cf6e38] border-r-[#e8a37d]" />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-[0_10px_24px_rgba(207,110,56,0.18)]">
            <div className="h-5 w-5 animate-bounce rounded-full bg-[#cf6e38]" />
          </div>
        </div>
          <h2 className="mt-8 text-2xl font-semibold text-[#201b17]">
            {t("browse.loadingTitle")}
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#73665c]">
            {t("browse.loadingDescription")}
          </p>
          <div className="mt-8 flex items-center gap-3">
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#cf6e38] [animation-delay:-0.3s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#e29a72] [animation-delay:-0.15s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#f0c2a6]" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function BrowseCatalogView({
  categories,
  error = "",
  isLoading = false,
  isRefreshing = false,
  hasNextPage = false,
  isLoadingMore = false,
  loadMore = () => {},
  menuItems,
  disableLocationFiltering = false,
  dietaryOptions = [],
  moreOptions,
}) {
  const { t } = useTranslation();
  const {
    attendeeCount,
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
  } = useBrowseFilters();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = parseCategorySearchParams(searchParams);
  const pageValue = Number(searchParams.get('page'));
  const currentPage = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  function setCurrentPage(value) {
    const page = typeof value === 'function' ? value(currentPage) : value;
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (page > 1) next.set('page',String(page)); else next.delete('page');
      return next;
    }, {replace:true});
  }
  const filterKey = JSON.stringify([attendeeCount,deliveryDate,deliveryTime,locationValue,searchQuery]);
  const previousFilters = useRef(filterKey);
  const hasMounted = useRef(false);



  const handleCategoryChange = (nextCategory) => {


    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("foodTypes");
    nextParams.delete("occasions");
    nextParams.delete("page");
    const categoryValue = getCategoryParamValue(nextCategory);

    if (categoryValue) {
      nextParams.set("category", categoryValue);
    } else {
      nextParams.delete("category");
    }

    setSearchParams(nextParams, { replace: true });
  };

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const filteredMenuItems = sortCatalogItems(
    (disableLocationFiltering
      ? menuItems
      : filterItemsByVendorLocation(
          menuItems,
          locationValue,
          (item) => item?.vendorData ?? item?.vendor ?? null,
        )
    ).filter((item) => {
      const searchableText = [
        item.title,
        item.name,
        item.description,
        ...(item.categoryTags ?? []),
        ...(item.detailLines ?? []),
        ...(item.dietaryTags ?? []),
        ...(item.offerTags ?? []),
        item.vendorName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch = normalizedSearchQuery
        ? searchableText.includes(normalizedSearchQuery)
        : true;
      const minimumGuests = item.minimumGuests ?? 0;
      const maximumGuests = item.maximumGuests ?? Number.POSITIVE_INFINITY;
      const matchesAttendees =
        attendeeCount <= 0
          ? true
          : attendeeCount >= minimumGuests && attendeeCount <= maximumGuests;
      const matchesCategory = matchesCategorySelection(
        item.categoryTags,
        selectedCategory,
      );

      return (
        matchesCategory &&
        matchesAttendees &&
        matchesSearch &&
        isVendorDeliverySlotAvailable(
          item?.vendorData ?? item?.vendor ?? null,
          deliveryDate,
          deliveryTime,
        ) &&
        matchesRatingFilter(item.rating, selectedRating) &&
        matchesDietaryFilter(item, selectedDietary) &&
        matchesOfferFilter(item, selectedOffers) &&
        matchesPricingFilter(item, selectedPricing) &&
        matchesOtherFilters(item, otherFilters)
      );
    }),
    selectedSort,
  );

  useEffect(() => {
    if(previousFilters.current === filterKey) return;
    previousFilters.current = filterKey;
    setSearchParams(previous => {const next=new URLSearchParams(previous);next.delete('page');return next;},{replace:true});
  }, [filterKey,setSearchParams]);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }

    window.scrollTo({ top: 0, behavior: "auto" });
  }, [currentPage]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredMenuItems.length / ITEMS_PER_PAGE),
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const paginatedItems = filteredMenuItems.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE,
  );
  const allCategoryOptions = [...categories, ...moreOptions].filter(
    (item) => item?.value !== "__more__",
  );
  const resolveCategoryLabel = (value) => {
    const matchedOption = allCategoryOptions.find(
      (item) =>
        item?.value === value || item?.slug === value || item?.name === value,
    );

    return matchedOption?.name ?? value;
  };
  const activeCategoryLabel = Array.isArray(selectedCategory)
    ? selectedCategory.map(resolveCategoryLabel).join(", ")
    : resolveCategoryLabel(formatCategoryLabel(selectedCategory));
  const selectedCategories = Array.isArray(selectedCategory) ? selectedCategory : selectedCategory ? [selectedCategory] : [];
  const categoryChips = selectedCategories.map(value => ({
    id: `category-${value}`,
    label: resolveCategoryLabel(value),
    onRemove: () => handleCategoryChange(selectedCategories.filter(item => item !== value)),
  }));

  if (isLoading) {
    return <BrowsePageLoader />;
  }

  if (error) {
    return (
      <section className="w-full px-4 py-8 sm:px-6 sm:py-10 md:px-20 md:py-12">
        <div className="mx-auto w-full max-w-7xl rounded-[28px] border border-red-200 bg-red-50 px-6 py-8 text-center">
          <h3 className="type-h3 text-red-700">{t("browse.loadErrorTitle")}</h3>
          <p className="mt-3 text-sm text-red-600">
            {t("browse.loadErrorMessage", {
              defaultValue:
                "Vi kunne ikke fullføre dette akkurat nå. Prøv igjen om et øyeblikk. Hvis det fortsetter å skje, ta kontakt med kundeservice.",
            })}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full px-4 py-5 sm:px-6 sm:py-8 md:px-20 md:py-12">
      <div className="mx-auto w-full max-w-7xl">
        <BrowseTabs />
        <BrowseCategoryStrip
          activeCategory={selectedCategory}
          categories={categories}
          moreOptions={moreOptions}
          onCategoryChange={handleCategoryChange}
        />
        <BrowseFilterBar
          categoryChips={categoryChips}
          onClearCategories={() => handleCategoryChange(null)}
          dietaryOptions={dietaryOptions}
          onApply={() => setCurrentPage(1)}
          resultsAnchorId="browse-results"
        />
        {isRefreshing ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#eadfd7] bg-[#fffaf6] px-4 py-2 text-sm text-[#7a6d61] sm:rounded-full">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#cf6e38] border-t-transparent" />
            {t("browse.updatingResults")}
          </div>
        ) : null}
      </div>

      <BrowseMenuSection
        sectionId="browse-results"
        title=""
        items={paginatedItems}
        totalItems={filteredMenuItems.length}
        activeCategoryLabel={activeCategoryLabel}
      />

      {hasNextPage ? (
        <div className="mx-auto mt-6 flex w-full max-w-7xl justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={isLoadingMore}
            className="rounded-full border border-[#d7cec3] px-5 py-2.5 text-sm font-semibold text-[#2b2b2b] transition hover:border-[#c85f33] hover:text-[#c85f33] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoadingMore ? t("browse.updatingResults") : t("browse.seeAll", { defaultValue: "Load more" })}
          </button>
        </div>
      ) : null}
      {totalPages > 1 ? (
        <div className="mx-auto mt-6 flex w-full max-w-7xl flex-wrap items-center justify-center gap-2 sm:mt-8">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={safeCurrentPage === 1}
            className={`rounded-full border px-3 py-2 text-sm font-semibold transition sm:px-4 ${
              safeCurrentPage === 1
                ? "cursor-not-allowed border-[#ddd6cd] text-[#b5ada4]"
                : "cursor-pointer border-[#d7cec3] text-[#2b2b2b] hover:border-[#c85f33] hover:text-[#c85f33]"
            }`}
          >
            {t("browse.previous")}
          </button>

          {Array.from({ length: totalPages }, (_, index) => index + 1).map(
            (page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition cursor-pointer sm:h-10 sm:w-10 ${
                  safeCurrentPage === page
                    ? "bg-[#c85f33] text-white"
                    : "border border-[#d7cec3] text-[#2b2b2b] hover:border-[#c85f33] hover:text-[#c85f33]"
                }`}
              >
                {page}
              </button>
            ),
          )}

          <button
            type="button"
            onClick={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
            disabled={safeCurrentPage === totalPages}
            className={`rounded-full border px-3 py-2 text-sm font-semibold transition sm:px-4 ${
              safeCurrentPage === totalPages
                ? "cursor-not-allowed border-[#ddd6cd] text-[#b5ada4]"
                : "cursor-pointer border-[#d7cec3] text-[#2b2b2b] hover:border-[#c85f33] hover:text-[#c85f33]"
            }`}
          >
            {t("browse.next")}
          </button>
        </div>
      ) : null}
    </section>
  );
}
