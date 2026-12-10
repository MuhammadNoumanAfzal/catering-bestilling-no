import {resolveMenuName} from "../utils/menuRoutes.js";
import { graphqlRequest } from "../../../lib/api/graphqlClient";
import { getStoredAccessToken } from '../../../lib/auth/authSession';
import { createCatalogCache } from '../../../utils/catalogCache.js';
import { isPublicVendorVisible } from "../../vendor/api/publicVisibility";
import { independentAddOnsEnabled, isIndependentAddOn, isDirectlyOrderableProduct } from "../utils/addOnTypes";
import {
  adaptApiProductToMenuItem,
  adaptApiVendorToProfile,
} from "../../vendor";
import {
  fetchVendorProfileBySlug,
  fetchVendorReviews,
} from "../../vendor/api/vendorService";
import { attachAddOnsToMenuItem } from "./menuMappers";
import {
  FETCH_PRODUCT_QUERY,
  FETCH_VENDOR_ADD_ONS_QUERY,
} from "./menuQueries";

function mapVendorAddOns(edges) {
  return (edges || [])
    .map((edge) => edge?.node)
    .filter(
      (node) =>
        node &&
        `${node.menuStatus ?? ""}`.toLowerCase() === "active",
    )
    .map((node) => {
      return {
        id: node.id,
        addOnType: node.addOnType,
        name: node.title || node.name,
        description: node.description || "",
        priceWithTax: node.priceWithTax,
        dietaryTags: node.dietaryTags || [],
        coverImage: node.coverImage
          ? {
              fileUrl: node.coverImage.fileUrl || "",
            }
          : null,
      };
    });
}

function enrichProductAddOnImages(product, vendorAddOns) {
  if (
    !product?.modal?.optionalSelections ||
    !Array.isArray(product.modal.optionalSelections) ||
    !Array.isArray(vendorAddOns) ||
    vendorAddOns.length === 0
  ) {
    return product;
  }

  const vendorAddOnByName = new Map(
    vendorAddOns.map((item) => [String(item.name || "").toLowerCase(), item]),
  );

  return {
    ...product,
    modal: {
      ...product.modal,
      optionalSelections: product.modal.optionalSelections.map((group) => ({
        ...group,
        options: (group.options || []).map((option) => {
          const matchedAddOn = vendorAddOnByName.get(
            String(option.label || option.name || "").toLowerCase(),
          );

          if (isIndependentAddOn(matchedAddOn)) return null;
          return {
            ...option,
            productId: matchedAddOn?.id || option.productId || option.id,
            image: matchedAddOn?.coverImage?.fileUrl || option.image || "",
          };
        }).filter(Boolean),
      })).filter((group) => group.options.length > 0),
    },
  };
}

async function fetchVendorAddOns(vendorId) {
  if (!vendorId) {
    return [];
  }

  try {
    const response = await graphqlRequest({
      query: FETCH_VENDOR_ADD_ONS_QUERY,
      variables: { vendorId: `${vendorId}` },
    });

    return mapVendorAddOns(response?.products?.edges);
  } catch {
    return [];
  }
}

async function hydrateMenuVendorRating(vendorProfile, vendorSlug) {
  const reviewCount = Number(vendorProfile?.reviewCount ?? 0);
  const rating = Number(vendorProfile?.rating ?? 0);

  if (!vendorProfile || !vendorSlug || reviewCount <= 0 || rating > 0) {
    return vendorProfile;
  }

  try {
    const reviewConnection = await fetchVendorReviews(vendorSlug, { first: 50 });
    const ratings = (reviewConnection.reviews || [])
      .map((review) => Number(review.rating ?? 0))
      .filter((value) => value > 0);

    if (ratings.length === 0) {
      return vendorProfile;
    }

    const averageRating =
      ratings.reduce((total, value) => total + value, 0) / ratings.length;

    return {
      ...vendorProfile,
      rating: averageRating.toFixed(1),
      reviewCount: Math.max(
        reviewCount,
        Number(reviewConnection.totalCount ?? ratings.length),
      ),
    };
  } catch {
    return vendorProfile;
  }
}

const menuDetailsCache = createCatalogCache();
export function fetchMenuDetails({ itemId, vendorSlug }) {
 return menuDetailsCache(JSON.stringify([itemId, vendorSlug]), getStoredAccessToken(), () => loadMenuDetails({itemId, vendorSlug}));
}
async function loadMenuDetails({ itemId, vendorSlug }) {
  if (!/^\d+$/.test(itemId)) {
    const profile=await fetchVendorProfileBySlug(vendorSlug);
    const items=(profile?.menuSections||[]).flatMap(section=>section.items||section.menuItems||[]);
    itemId=resolveMenuName(items,itemId);
  }
  let response = await graphqlRequest({
    query: FETCH_PRODUCT_QUERY,
    variables: { id: itemId, includeMenuContents: !independentAddOnsEnabled },
    publicRequest: true,
  });

  // Standalone products have no menu contents or menu-attached add-ons.
  if (independentAddOnsEnabled && response.product && !isIndependentAddOn(response.product)) {
    response = await graphqlRequest({
      query: FETCH_PRODUCT_QUERY,
      variables: { id: itemId, includeMenuContents: true },
      publicRequest: true,
    });
  }

  if (!response.product) {
    throw new Error("Product not found.");
  }

  if (!response.product.vendor || !isPublicVendorVisible(response.product.vendor)) {
    throw new Error("Vendor is not available.");
  }

  if (`${response.product.menuStatus ?? ""}`.toLowerCase() !== "active" || !isDirectlyOrderableProduct(response.product)) {
    throw new Error("Product is not available.");
  }

  const responseVendorSlug =
    response.product.vendor?.slug ||
    `${response.product.vendor?.name ?? ""}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");

  if (vendorSlug && responseVendorSlug && responseVendorSlug !== vendorSlug) {
    throw new Error("Product does not belong to the requested vendor.");
  }

  const [productResult, vendorProfileResult, vendorAddOns] = await Promise.all([
    Promise.resolve(adaptApiProductToMenuItem(response.product)),
    Promise.resolve(adaptApiVendorToProfile(response.product.vendor))
      .then(async (vendorProfile) => {
        if (vendorProfile) {
          return vendorProfile;
        }

        if (!responseVendorSlug) {
          return null;
        }

        try {
          return await fetchVendorProfileBySlug(responseVendorSlug);
        } catch {
          return null;
        }
      })
      .then((vendorProfile) => hydrateMenuVendorRating(vendorProfile, vendorSlug)),
    fetchVendorAddOns(response.product.vendor?.id),
  ]);

  if (!vendorProfileResult) {
    throw new Error("Vendor is not available.");
  }

  const hasProductLevelAddOns =
    Array.isArray(productResult?.modal?.optionalSelections) &&
    productResult.modal.optionalSelections.length > 0;
  const product = isIndependentAddOn(productResult) ? productResult : hasProductLevelAddOns
    ? enrichProductAddOnImages(productResult, vendorAddOns)
    : attachAddOnsToMenuItem(productResult, vendorAddOns);

  return {
    product,
    vendor: vendorProfileResult,
  };
}
