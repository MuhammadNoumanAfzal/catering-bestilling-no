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
  const keys = ["allVendors", "searchedVendors", "featuredVendors", "popularVendors", "popularProducts"];
  const groups = keys.map((key) => mapped[key] || []);
  const enriched = await hydrateRatingsForItems(groups.flat());
  let offset = 0;
  return Object.fromEntries(keys.map((key, index) => {
    const result = enriched.slice(offset, offset + groups[index].length);
    offset += groups[index].length;
    return [key, result];
  }));
}
