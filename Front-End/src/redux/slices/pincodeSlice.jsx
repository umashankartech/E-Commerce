import { createSlice } from "@reduxjs/toolkit";
import { validatePincode } from "../Actions/pincodeActions";

// ✅ Function to get pincode from sessionStorage (if available)
const getStoredPincode = () => {
  return sessionStorage.getItem("pincode") || "100001"; // Default fallback
};

const getStoredEstimatedDays = () => {
  return sessionStorage.getItem("estimatedDays") || 2; // Default fallback
};

const pincodeSlice = createSlice({
  name: "pincode",
  initialState: {
    value: getStoredPincode(), // ✅ Check sessionStorage first
    estimatedDays: getStoredEstimatedDays(),
    status: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(validatePincode.pending, (state) => {
        state.status = "loading";
      })
      .addCase(validatePincode.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.value = action.payload.pincode;
        state.estimatedDays = action.payload.estimatedDays;
        state.error = null;

        // ✅ Store validated pincode & estimatedDays in sessionStorage
        sessionStorage.setItem("pincode", action.payload.pincode);
        sessionStorage.setItem("estimatedDays", action.payload.estimatedDays);
      })
      .addCase(validatePincode.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
        
        // Clear invalid session storage
        sessionStorage.removeItem("pincode");
        sessionStorage.removeItem("estimatedDays");
      
        // Optionally clear Redux value too
        state.value = "100001"; // fallback default
        state.estimatedDays = 2;
      });
      
  },
});

export default pincodeSlice.reducer;
