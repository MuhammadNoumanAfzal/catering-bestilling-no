import { graphqlRequest } from "../../../lib/api/graphqlClient";
import { mapHomeResponse } from "./homeMappers";
import { FETCH_HOME_DATA_QUERY } from "./homeQueries";
import { hydrateRatingsForItems } from "../../../utils/ratingHydrator";

export async function fetchHomeContent(filters = {}, signal, onInitialData) {
  const hasLocationSearch = Boolean(filters.postCode || filters.areaName);
  const response = await graphqlRequest({
    query: FETCH_HOME_DATA_QUERY,
    variables: {
      postCode: filters.postCode || null,
      areaName: filters.areaName || null,
    },
    signal,
  });
  const mapped = mapHomeResponse(response, {hasLocationSearch});
  if (!signal?.aborted) onInitialData?.(mapped);
  const fallbackAllVendors = mapped.allVendors || [];
  const fallbackSearchedVendors = mapped.searchedVendors || [];

  const [
    allVendors,
    searchedVendors,
    featuredVendors,
    popularVendors,
    popularProducts,
  ] = await Promise.all([
    hydrateRatingsForItems(fallbackAllVendors),
    hydrateRatingsForItems(fallbackSearchedVendors),
    hydrateRatingsForItems(mapped.featuredVendors),
    hydrateRatingsForItems(mapped.popularVendors),
    hydrateRatingsForItems(mapped.popularProducts),
  ]);

  return {
    allVendors,
    searchedVendors,
    featuredVendors,
    popularVendors,
    popularProducts,
  };
}
