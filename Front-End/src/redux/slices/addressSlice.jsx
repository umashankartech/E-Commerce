import { createSlice } from "@reduxjs/toolkit";
import {
  fetchAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} from "../Actions/addressActions.jsx";

const addressSlice = createSlice({
  name: "address",

  initialState: {
    addresses: [],
    status: "idle",
    error: null,
  },

  reducers: {
    clearAddressError: (state) => {
      state.error = null;
    },
  },

  extraReducers: (builder) => {
    builder

      // =========================
      // Fetch Addresses
      // =========================
      .addCase(fetchAddresses.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(fetchAddresses.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.addresses = action.payload;
      })

      .addCase(fetchAddresses.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      // =========================
      // Add Address
      // =========================
      .addCase(addAddress.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(addAddress.fulfilled, (state, action) => {
        state.status = "succeeded";

        const newAddress = action.payload?.address;

        if (!newAddress) return;

        // If the new address is default,
        // remove default status from existing addresses.
        if (newAddress.isDefault) {
          state.addresses = state.addresses.map((address) => ({
            ...address,
            isDefault: false,
          }));
        }

        state.addresses.push(newAddress);
      })

      .addCase(addAddress.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      // =========================
      // Update Address
      // =========================
      .addCase(updateAddress.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(updateAddress.fulfilled, (state, action) => {
        state.status = "succeeded";

        const updatedAddress = action.payload?.address;

        if (!updatedAddress) return;

        if (updatedAddress.isDefault) {
          // Make this address the only default address.
          state.addresses = state.addresses.map((address) => ({
            ...address,
            isDefault: address.id === updatedAddress.id,
          }));
        } else {
          const index = state.addresses.findIndex(
            (address) => address.id === updatedAddress.id
          );

          if (index !== -1) {
            state.addresses[index] = updatedAddress;
          }
        }
      })

      .addCase(updateAddress.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      // =========================
      // Delete Address
      // =========================
      .addCase(deleteAddress.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(deleteAddress.fulfilled, (state, action) => {
        state.status = "succeeded";

        const deletedAddressId = action.payload?.addressId;

        state.addresses = state.addresses.filter(
          (address) => address.id !== deletedAddressId
        );
      })

      .addCase(deleteAddress.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      });
  },
});

export const { clearAddressError } = addressSlice.actions;

export default addressSlice.reducer;