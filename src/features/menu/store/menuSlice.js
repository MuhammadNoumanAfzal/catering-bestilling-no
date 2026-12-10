import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchMenuDetails } from "../api";

export const fetchProductDetails = createAsyncThunk(
  "menu/fetchProductDetails",
  async (payload, { rejectWithValue }) => {
    try {
      return await fetchMenuDetails(payload);
    } catch (error) {
      return rejectWithValue(
        error.message || "Failed to fetch product details.",
      );
    }
  },
);

const initialState = {
  currentProduct: null,
  associatedVendor: null,
  status: "idle",
  error: null,
  currentKey: null,
  requestId: null,
};

const menuSlice = createSlice({
  name: "menu",
  initialState,
  reducers: {
    clearMenuState(state) {
      state.currentProduct = null;
      state.associatedVendor = null;
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProductDetails.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchProductDetails.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "succeeded";
        state.currentProduct = action.payload.product;
        state.associatedVendor = action.payload.vendor;
        state.currentKey = JSON.stringify([action.meta.arg.itemId, action.meta.arg.vendorSlug]);
      })
      .addCase(fetchProductDetails.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "failed";
        state.error = action.payload || "Failed to load product details.";
      });
  },
});

export const { clearMenuState } = menuSlice.actions;
export default menuSlice.reducer;
