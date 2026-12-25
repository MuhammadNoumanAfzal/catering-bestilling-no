import { useEffect, useMemo, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useBrowseFilters } from "../../../app/context/BrowseFiltersContext";
import {
  formatCategoryLabel,
  parseCategoryParamValue,
} from "../../browse/utils/categoryFilters";
import { fetchVendorProfiles } from "../../vendor/api";
import { CatalogListingPageLayout, VendorCard } from "../components";
import { HOME_LISTING_PAGE_SIZE } from "../constants/homeConstants";
import { useHomeData } from "../hooks/useHomeData";
import {
  buildAvailabilityEmptyMessage,
  filterVendorListingItems,
  normalizeSearchQuery,
} from "../utils/homeCatalog";

export default function VendorListingPage() {
  const { t, i18n } = useTranslation();
  const isNo = /^(no|nb|nn)/i.test(i18n.resolvedLanguage || i18n.language || "nb");
  const { vendorType } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { deliveryDate, deliveryTime, locationValue, searchQuery } = useBrowseFilters();
  const { allVendors, popularVendors, featuredVendors } = useHomeData();
  const [visibleCount, setVisibleCount] = useState(HOME_LISTING_PAGE_SIZE);
  const [directVendors, setDirectVendors] = useState([]);
  const selectedCategory = parseCategoryParamValue(searchParams.get("category"));
  const activeCategoryLabel = formatCategoryLabel(selectedCategory);
  const acceptsOffersOnly = searchParams.get("acceptsOfferRequests") === "true";

  const toggleAcceptsOffers = () => {
    const next = new URLSearchParams(searchParams);
    if (acceptsOffersOnly) {
      next.delete("acceptsOfferRequests");
    } else {
      next.set("acceptsOfferRequests", "true");
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    setVisibleCount(HOME_LISTING_PAGE_SIZE);
  }, [selectedCategory, vendorType]);

  useEffect(() => {
    let isMounted = true;

    async function loadDirectVendors() {
      if (vendorType !== "all" || allVendors.length > 0) {
        if (isMounted) {
          setDirectVendors([]);
        }
        return;
      }

      try {
        const vendors = await fetchVendorProfiles();

        if (isMounted) {
          setDirectVendors(Array.isArray(vendors) ? vendors : []);
        }
      } catch {
        if (isMounted) {
          setDirectVendors([]);
        }
      }
    }

    loadDirectVendors();

    return () => {
      isMounted = false;
    };
  }, [allVendors.length, vendorType]);

  const isAll = vendorType === "all";
  const isPopular = vendorType === "popular";
  const isFeatured = vendorType === "featured";

  if (!isAll && !isPopular && !isFeatured) {
    return <Navigate to="/" replace />;
  }

  const badge = t("vendors.badge", { defaultValue: "Vendors" });
  const title = isAll
    ? t("vendors.allTitle", { defaultValue: "All Vendors" })
    : isPopular
      ? t("vendors.popularTitle", { defaultValue: "Popular Vendors" })
      : t("vendors.featuredTitle", { defaultValue: "Featured Vendors" });
  const description = isAll
    ? t("vendors.allDescription", {
        defaultValue:
          "Browse all available vendors in one place and filter by location, category, or search to find the best fit for your event.",
      })
    : isPopular
      ? t("vendors.popularDescription", {
          defaultValue:
            "Explore the vendors customers order from most often for everyday lunches and office catering.",
        })
      : t("vendors.featuredDescription", {
          defaultValue:
            "Browse a hand-picked mix of vendors offering standout menus for team lunches, meetings, and events.",
        });
  const vendors = isAll
    ? (allVendors.length > 0 ? allVendors : directVendors)
    : isPopular
      ? popularVendors
      : featuredVendors;
  const normalizedSearchQuery = normalizeSearchQuery(searchQuery);
  const filteredVendors = useMemo(() => {
    const base = filterVendorListingItems(vendors, {
      category: selectedCategory,
      deliveryDate,
      deliveryTime,
      locationValue,
      searchQuery: normalizedSearchQuery,
    });
    return acceptsOffersOnly ? base.filter((v) => Boolean(v.acceptsOfferRequests)) : base;
  }, [acceptsOffersOnly, deliveryDate, deliveryTime, locationValue, normalizedSearchQuery, selectedCategory, vendors]);
  const visibleVendors = filteredVendors.slice(0, visibleCount);
  const hasMore = visibleCount < filteredVendors.length;

  return (
    <CatalogListingPageLayout
      badge={badge}
      title={title}
      description={description}
      activeCategoryLabel={activeCategoryLabel}
      emptyMessage={
        acceptsOffersOnly
          ? isNo
            ? "Ingen leverandører funnet som tar imot tilbudsforespørsler."
            : "No vendors found accepting offer requests."
          : buildAvailabilityEmptyMessage({
              activeCategoryLabel,
              locationFilter: locationValue,
              type: "vendors",
            })
      }
      hasItems={true}
      hasMore={hasMore}
      onShowMore={() =>
        setVisibleCount((current) =>
          Math.min(current + HOME_LISTING_PAGE_SIZE, filteredVendors.length),
        )
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={toggleAcceptsOffers}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold transition ${
            acceptsOffersOnly
              ? "border-[#cf6e38] bg-[#cf6e38] text-white shadow-[0_6px_14px_rgba(207,110,56,0.22)]"
              : "border-[#e2d5ca] bg-white text-[#14100d] hover:border-[#cf6e38] hover:text-[#cf6e38]"
          }`}
        >
          {isNo ? "Tar imot tilbud" : "Accepts offers"}
        </button>
        {acceptsOffersOnly ? (
          <button
            type="button"
            onClick={toggleAcceptsOffers}
            className="cursor-pointer text-[12.5px] font-semibold text-[#c45f2b] underline-offset-2 hover:underline"
          >
            {isNo ? "Nullstill filter" : "Clear filter"}
          </button>
        ) : null}
      </div>

      {filteredVendors.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-[#dfd4cb] bg-[#faf7f4] px-6 py-12 text-center text-[14px] font-medium text-[#3a3029]">
          {acceptsOffersOnly
            ? isNo
              ? "Ingen leverandører funnet."
              : "No vendors found."
            : buildAvailabilityEmptyMessage({
                activeCategoryLabel,
                locationFilter: locationValue,
                type: "vendors",
              })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleVendors.map((vendor) => (
            <VendorCard key={vendor.id ?? vendor.name} {...vendor} />
          ))}
        </div>
      )}
    </CatalogListingPageLayout>
  );
}
