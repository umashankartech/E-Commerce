import { createAsyncThunk } from "@reduxjs/toolkit";
import API from "../../utils/axios.jsx";

const API_URL = "/address";

// =========================
// Fetch Addresses
// =========================
export const fetchAddresses = createAsyncThunk(
  "address/fetchAddresses",
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get(API_URL);

      return response.data.addresses;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to fetch addresses"
      );
    }
  }
);

// =========================
// Add Address
// =========================
export const addAddress = createAsyncThunk(
  "address/addAddress",
  async (addressData, { rejectWithValue }) => {
    try {
      const response = await API.post(
        `${API_URL}/addAddress`,
        addressData,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to add address"
      );
    }
  }
);

// =========================
// Update Address
// =========================
export const updateAddress = createAsyncThunk(
  "address/updateAddress",
  async ({ addressId, addressData }, { rejectWithValue }) => {
    try {
      const response = await API.put(
        `${API_URL}/updateAddress/${addressId}`,
        addressData,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to update address"
      );
    }
  }
);

// =========================
// Delete Address
// =========================
export const deleteAddress = createAsyncThunk(
  "address/deleteAddress",
  async (addressId, { rejectWithValue }) => {
    try {
      const response = await API.delete(
        `${API_URL}/deleteAddress/${addressId}`
      );

      return {
        ...response.data,
        addressId,
      };
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to delete address"
      );
    }
  }
);