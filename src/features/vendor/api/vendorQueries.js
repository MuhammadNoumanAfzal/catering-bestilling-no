import { standaloneProductFields, orderableProductFilter } from "../../menu/utils/addOnTypes.js";

export const FETCH_VENDORS_QUERY = `
  query FetchVendors {
    vendors {
      edges {
        node {
          id
          name
          slug
          status
          isActive
          applicationStatus
          isPubliclyVisible
          hasPublicActiveMenus
          publicActiveMenuCount
          rating
          reviewsCount
          logoUrl
          coverPhotoUrl
          categoryTags
          deliverySettings {
            id
            baseDeliveryFee
            freeDeliveryOver
            pickupAddress
            pickupInstructions
            minimumOrderNoticeHours
            deliveryDays
            deliveryTimeSlots {
              day
              start
              end
            }
          }
          businessSettings {
            logoUrl
            coverPhotoUrl
            id
            businessAddress
            businessHours {
              id
              day
              enabled
              openTime
              closeTime
            }
          }
          specialClosures {
            edges {
              node {
                id
                startDate
                endDate
                reason
                status
                type {
                  id
                  name
                  slug
                }
              }
            }
          }
          serviceAreas {
            id
            name
            region
            city
            postCode
            isActive
          }
          menuCategories {
            id
            name
            description
            vendorProducts {
              id
              name
              menuStatus
              productType
              ${standaloneProductFields}
              description
              priceWithTax
              averageRating
              ordersCount
              badge
              isPopular
              isFeatured
              slug
              categoryTags
              contains
              dietaryTags {
                id
                name
                slug
              }
              allergens
              minLeadTimeDays
              minLeadTimeHours
              minimumGuests
              pricingType
              isAvailabilityWindowEnabled
              availableFrom
              availableUntil
              coverImage {
                id
                fileUrl
              }
            }
          }
        }
      }
    }
  }
`;

export const FETCH_VENDOR_BY_SLUG_QUERY = `
  query GetVendorBySlug($slug: String!, $includeReviewPermissions: Boolean! = false) {
    vendor(slug: $slug) {
      id
      slug
      name
      status
      isActive
      applicationStatus
      isPubliclyVisible
      hasPublicActiveMenus
      publicActiveMenuCount
      rating
      reviewsCount
      canReview @include(if: $includeReviewPermissions)
      hasReviewed @include(if: $includeReviewPermissions)
      reviewSummary {
        averageRating
        totalCount
        ratingBreakdown {
          stars
          count
        }
      }
      logoUrl
      coverPhotoUrl
      categoryTags
      businessSettings {
        logoUrl
        coverPhotoUrl
        businessAddress
        businessHours {
          id
          day
          enabled
          openTime
          closeTime
        }
      }
      specialClosures {
        edges {
          node {
            id
            startDate
            endDate
            reason
            status
            type {
              id
              name
              slug
            }
          }
        }
      }
      serviceAreas {
        id
        name
        region
        city
        postCode
        isActive
      }
      deliverySettings {
        id
        baseDeliveryFee
        freeDeliveryOver
        pickupAddress
        pickupInstructions
        minimumOrderNoticeHours
        deliveryDays
        deliveryTimeSlots {
          day
          start
          end
        }
      }
      menuCategories {
        id
        name
        description
        vendorProducts {
          id
          slug
          name
          menuStatus
          productType
          ${standaloneProductFields}
          description
          priceWithTax
          averageRating
          ordersCount
          badge
          isPopular
          isFeatured
          categoryTags
          contains
          dietaryTags {
            id
            name
            slug
          }
          allergens
          minLeadTimeDays
          minLeadTimeHours
          minimumGuests
          pricingType
          isAvailabilityWindowEnabled
          availableFrom
          availableUntil
          coverImage {
            id
            fileUrl
          }
        }
      }
    }
  }
`;

export const FETCH_VENDOR_REVIEWS_QUERY = `
  query GetVendorReviews($vendorSlug: String!, $first: Int, $after: String) {
    vendor(slug: $vendorSlug) {
      id
      slug
      reviews(first: $first, after: $after) {
        edges {
          node {
            id
            rating
            title
            comment
            occasion
            eventDate
            authorName
            createdOn
            status
            orderId
            vendorReply {
              id
              message
              createdOn
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
        totalCount
      }
    }
  }
`;

export const SUBMIT_VENDOR_REVIEW_MUTATION = `
  mutation SubmitVendorReview($input: VendorReviewInput!) {
    createVendorReview(input: $input) {
      success
      message
      review {
        id
        rating
        title
        comment
        occasion
        eventDate
        authorName
        createdOn
        status
        vendorReply {
          id
          message
          createdOn
        }
      }
    }
  }
`;

export const FETCH_SAVED_VENDORS_QUERY = `
  query GetSavedVendors {
    savedVendors {
      id
      slug
      name
      logoUrl
      coverPhotoUrl
      rating
    }
  }
`;

export const SAVE_VENDOR_MUTATION = `
  mutation SaveVendor($vendorId: ID!) {
    saveVendor(vendorId: $vendorId) {
      success
      message
    }
  }
`;

export const REMOVE_SAVED_VENDOR_MUTATION = `
  mutation RemoveSavedVendor($vendorId: ID!) {
    removeSavedVendor(vendorId: $vendorId) {
      success
      message
    }
  }
`;

export const FETCH_VENDOR_CATALOGUE_QUERY = `
 query VendorCatalogue($vendor: String!, $after: String) {
 products(vendor:$vendor, after:$after, first:100, ${orderableProductFilter}) {
 pageInfo { hasNextPage endCursor }
 edges { node {
          id
          slug
          name
          menuStatus
          productType
          ${standaloneProductFields}
          description
          priceWithTax
          averageRating
          ordersCount
          badge
          isPopular
          isFeatured
          categoryTags
          contains
          dietaryTags {
            id
            name
            slug
          }
          allergens
          minLeadTimeDays
          minLeadTimeHours
          minimumGuests
          pricingType
          isAvailabilityWindowEnabled
          availableFrom
          availableUntil
          coverImage {
            id
            fileUrl
          }

} }
}
}`;
