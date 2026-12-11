import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchHomeContent } from "../api";

export const fetchHomeData = createAsyncThunk(
  "home/fetchHomeData",
  async (filters = {}, { rejectWithValue, signal, dispatch, requestId }) => {
    try {
      const data = await fetchHomeContent(filters, signal, data => dispatch({type:'home/initialDataReceived',payload:data,meta:{requestId}}));
      return {...data, fetchedAt: Date.now()};
    } catch (error) {
      if (error?.name === "AbortError") {
        throw error;
      }

      return rejectWithValue(error.message || "Failed to fetch home data.");
    }
  },
  {condition: (filters, {getState}) => {
    const home = getState().home;
    return !(home.resultsFilterKey === JSON.stringify(filters || {}) && home.lastFetchedAt && Date.now() - home.lastFetchedAt < 60000);
  }},
);

const initialState = {
  allVendors: [],
  searchedVendors: [],
  featuredVendors: [],
  popularVendors: [],
  popularProducts: [],
  status: "idle",
  error: null,
  hasLoadedOnce: false,
  currentRequestId: null,
  resultsFilterKey: null,
  requestFilterKey: null,
  lastFetchedAt: 0,
};

const homeSlice = createSlice({
  name: "home",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHomeData.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.currentRequestId = action.meta.requestId;
        state.requestFilterKey = JSON.stringify(action.meta.arg || {});
      })
      .addCase('home/initialDataReceived', (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        Object.assign(state, action.payload);
        state.resultsFilterKey = state.requestFilterKey;
        state.hasLoadedOnce = true;
        state.status = "succeeded";
        state.lastFetchedAt = Date.now();
      })
      .addCase(fetchHomeData.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.status = "succeeded";
        state.hasLoadedOnce = true;
        state.allVendors = action.payload.allVendors;
        state.searchedVendors = action.payload.searchedVendors;
        state.featuredVendors = action.payload.featuredVendors;
        state.popularVendors = action.payload.popularVendors;
        state.popularProducts = action.payload.popularProducts;
        state.lastFetchedAt = action.payload.fetchedAt;
      })
      .addCase(fetchHomeData.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        if (action.meta.aborted) {
          return;
        }

        state.status = "failed";
        state.error = action.payload || "Failed to load home data.";
      });
  },
});

export default homeSlice.reducer;
