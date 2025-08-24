import { createAsyncThunk } from "@reduxjs/toolkit";
import API, { setPincode } from "../../utils/axios.jsx";

const API_URL = "/pincode";

// ✅ Validate and Store Pincode in sessionStorage ONLY IF valid
export const validatePincode = createAsyncThunk(
  "pincode/validatePincode",
  async (pincode, { rejectWithValue }) => {
    try {
      const response = await API.get(API_URL, {
        headers: { pincode }, // Already included via interceptor
      });

      if (response.status === 200 && response.data.estimatedDays) {
        setPincode(pincode); // ✅ Store ONLY IF valid
        return { pincode, estimatedDays: response.data.estimatedDays };
      } else {
        throw new Error("Invalid Pincode"); // Handle unexpected API response
      }
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Invalid Pincode");
    }
  }
);
