import { standaloneProductFields } from "../utils/addOnTypes.js";

export const FETCH_PRODUCT_QUERY = `
  query FetchProduct($id: ID!, $includeMenuContents: Boolean! = true) {
    product(id: $id) {
      id
      productType
      ${standaloneProductFields}
      name
      title
      description
      priceWithTax
      taxPercent
      menuStatus
      pricingType
      averageRating
      minimumGuests
      availableDays
      isAvailabilityWindowEnabled
      availableFrom
      availableUntil
      dietaryTags {
        id
        name
        slug
      }
      allergens
      coverImage {
        id
        fileUrl
      }
      optionalAddOns @include(if: $includeMenuContents) {
        id
        name
        minSelect
        maxSelect
        isRequired
        options {
          id
          name
          price
        }
      }
      menuItems @include(if: $includeMenuContents) {
        id
        title
        description
        imageUrl
        allergens {
          id
          name
          slug
        }
      }
      vendor {
        id
        status
        applicationStatus
        isPubliclyVisible
        slug
        name
        logoUrl
        coverPhotoUrl
        rating
        reviewsCount
        deliverySettings {
          id
          baseDeliveryFee
          freeDeliveryOver
          minimumOrderNoticeHours
          deliveryDays
          deliveryTimeSlots {
            day
            start
            end
          }
        }
        businessSettings {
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
      }
    }
  }
`;

export const FETCH_VENDOR_ADD_ONS_QUERY = `
  query GetVendorAddOns($vendorId: String!) {
    products(productType: "add-on", vendor: $vendorId) {
      edges {
        node {
          id
          ${standaloneProductFields}
          name
          title
          description
          priceWithTax
          taxPercent
          menuStatus
          dietaryTags {
            id
            name
            slug
          }
          coverImage {
            id
            fileUrl
          }
        }
      }
    }
  }
`;
