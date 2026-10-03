import { createSlice } from "@reduxjs/toolkit";
import { validateCheckout } from "../Actions/checkoutActions.jsx";

const checkoutSlice = createSlice({
  name: "checkout",

  initialState: {
    selectedAddressId: null,
    selectedAddress: null,

    checkoutSummary: {
      total: 0,
      totalWeight: 0,
      extraWeightCharge: 0,
      shippingCharge: 0,
      tax: 0,
      grandTotal: 0,
    },

    unavailableItems: [],

    status: "idle",
    error: null,
    validated: false,
  },

  reducers: {
    clearCheckout: (state) => {
      state.selectedAddressId = null;
      state.selectedAddress = null;

      state.checkoutSummary = {
        total: 0,
        totalWeight: 0,
        extraWeightCharge: 0,
        shippingCharge: 0,
        tax: 0,
        grandTotal: 0,
      };

      state.unavailableItems = [];
      state.status = "idle";
      state.error = null;
      state.validated = false;
    },

    setSelectedAddress: (state, action) => {
      state.selectedAddressId = action.payload.id;
      state.selectedAddress = action.payload;

      // Previous validation is no longer valid
      // because the delivery address changed.
      state.validated = false;
      state.error = null;
      state.unavailableItems = [];
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(validateCheckout.pending, (state) => {
        state.status = "loading";
        state.error = null;
        state.unavailableItems = [];
        state.validated = false;
      })

      .addCase(validateCheckout.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;

        state.selectedAddress = action.payload.address;

        state.selectedAddressId = action.payload.address?.id;

        state.checkoutSummary = action.payload.summary;

        state.unavailableItems = [];

        state.validated = true;
      })

      .addCase(validateCheckout.rejected, (state, action) => {
        state.status = "failed";
        state.validated = false;

        const errorData = action.payload;

        state.error =
          errorData?.message ||
          "Failed to validate checkout.";

        state.unavailableItems =
          errorData?.unavailableItems || [];
      });
  },
});

export const {
  clearCheckout,
  setSelectedAddress,
} = checkoutSlice.actions;

export default checkoutSlice.reducer;