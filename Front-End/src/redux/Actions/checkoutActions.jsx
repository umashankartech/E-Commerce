import { createAsyncThunk } from "@reduxjs/toolkit";
import API from "../../utils/axios.jsx";

const CART_API_URL = "/cart";

export const validateCheckout = createAsyncThunk(
  "checkout/validateCheckout",
  async (addressId, { rejectWithValue }) => {
    try {
      const response = await API.post(
        `${CART_API_URL}/validate-checkout`,
        {
          addressId,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to validate checkout"
      );
    }
  }
);