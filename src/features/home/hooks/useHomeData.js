import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchHomeData } from "../store/homeSlice";
import {
  selectAllVendors,
  selectFeaturedVendors,
  selectHomeError,
  selectHomeHasLoadedOnce,
  selectHomeStatus,
  selectPopularProducts,
  selectPopularVendors,
  selectSearchedVendors,
} from "../selectors/homeSelectors";

export function useHomeData(filters = {}) {
  const dispatch = useDispatch();
  const allVendors = useSelector(selectAllVendors);
  const searchedVendors = useSelector(selectSearchedVendors);
  const featuredVendors = useSelector(selectFeaturedVendors);
  const popularVendors = useSelector(selectPopularVendors);
  const popularProducts = useSelector(selectPopularProducts);
  const status = useSelector(selectHomeStatus);
  const error = useSelector(selectHomeError);
  const hasLoadedOnce = useSelector(selectHomeHasLoadedOnce);
  const resultsFilterKey = useSelector(state => state.home.resultsFilterKey);
  const serializedFilters = JSON.stringify(filters);
  const sameResults = resultsFilterKey === serializedFilters;

  useEffect(() => {
    const request = dispatch(fetchHomeData(filters));

    return () => {
      request.abort();
    };
  }, [dispatch, serializedFilters]);

  return {
    allVendors: sameResults ? allVendors : [],
    searchedVendors: sameResults ? searchedVendors : [],
    featuredVendors: sameResults ? featuredVendors : [],
    popularVendors: sameResults ? popularVendors : [],
    popularProducts: sameResults ? popularProducts : [],
    status,
    error,
    hasLoadedOnce,
  };
}
