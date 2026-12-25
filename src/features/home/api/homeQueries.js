import { standaloneProductFields } from '../../menu/utils/addOnTypes.js';

// Vendor details are fetched once; product cards are joined by vendor ID locally.
export const FETCH_HOME_DATA_QUERY = `
 query FetchHomeData($postCode: String, $areaName: String) {
  allVendors: vendors(postCode: $postCode, areaName: $areaName) { edges { node {
   id name slug isPopular isFeatured status isActive applicationStatus
   isPubliclyVisible hasPublicActiveMenus publicActiveMenuCount postCode rating
   acceptsOfferRequests minimumOfferAmount
   discountPercentage logoUrl coverPhotoUrl categoryTags reviewsCount
   serviceAreas { id name postCode isActive }
   foodTypes { id name slug } occasions { id name slug }
   businessSettings { businessAddress businessHours { id day enabled openTime closeTime } }
   menuCategories { id vendorProducts { id priceWithTax pricingType menuStatus productType ${standaloneProductFields} } }
   specialClosures { edges { node { id startDate endDate status } } }
   deliverySettings { minimumOrderNoticeHours baseDeliveryFee freeDeliveryOver pickupAddress pickupInstructions deliveryDays deliveryTimeSlots { day start end } }
  } } }
  popularProducts: products(isPopular: true) { edges { node {
   id name menuStatus productType ${standaloneProductFields} description averageRating ordersCount badge
   priceWithTax pricingType categoryTags minimumGuests
   foodTypes { id name slug } occasions { id name slug }
   dietaryTags { id name slug isActive sortOrder } coverImage { fileUrl }
   vendor { id name slug rating logoUrl }
  } } }
 }`;
