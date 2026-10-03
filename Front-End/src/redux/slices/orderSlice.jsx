import { createSlice } from "@reduxjs/toolkit";
import {
  checkoutOrder,
  fetchOrders,
  getOrderById,
  createPaymentOrder,
  verifyPayment,
  recoverPayment,
} from "../Actions/orderActions.jsx";

const orderSlice = createSlice({
  name: "order",

  initialState: {
    order: null,
    orders: [],
    orderedAddress: null,
    orderedItems: [],
    status: "idle",
    error: null,

    paymentOrder: null,
    paymentStatus: "idle",
    paymentError: null,

    paymentVerificationStatus: "idle",
    paymentVerificationError: null,
  },

  reducers: {
    clearOrder: (state) => {
      state.order = null;
      state.orderedAddress = null;
      state.orderedItems = [];
      state.status = "idle";
      state.error = null;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(checkoutOrder.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(checkoutOrder.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;

        state.order = action.payload.order;
        state.orderedAddress = action.payload.orderedAddress;
        state.orderedItems = action.payload.orderedItems;
      })

      .addCase(checkoutOrder.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload?.message || "Failed to create order.";
      })
      .addCase(getOrderById.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(getOrderById.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        state.order = action.payload.order;
        state.orderedAddress = action.payload.order.orderedAddress;
        state.orderedItems = action.payload.order.orderedItems;
      })
      .addCase(getOrderById.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload?.message || "Failed to fetch order";
      })
      .addCase(fetchOrders.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(fetchOrders.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        state.orders = action.payload.orders;
      })

      .addCase(fetchOrders.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload?.message || "Failed to fetch orders";
      })
      .addCase(createPaymentOrder.pending, (state) => {
        state.paymentStatus = "loading";
        state.paymentError = null;
      })
      .addCase(createPaymentOrder.fulfilled, (state, action) => {
        state.paymentStatus = "succeeded";
        state.paymentError = null;
        state.paymentOrder = action.payload;
      })
      .addCase(createPaymentOrder.rejected, (state, action) => {
        state.paymentStatus = "failed";
        state.paymentError =
          action.payload?.message || "Failed to create payment order.";
      })
      .addCase(verifyPayment.pending, (state) => {
        state.paymentVerificationStatus = "loading";
        state.paymentVerificationError = null;
      })
      .addCase(verifyPayment.fulfilled, (state, action) => {
        state.paymentVerificationStatus = "succeeded";
        state.paymentVerificationError = null;
        state.order = action.payload.order;
      })
      .addCase(verifyPayment.rejected, (state, action) => {
        state.paymentVerificationStatus = "failed";
        state.paymentVerificationError =
          action.payload?.message || "Payment verification failed.";
      })
      .addCase(recoverPayment.pending, (state) => {
        state.paymentVerificationStatus = "loading";
        state.paymentVerificationError = null;
      })

      .addCase(recoverPayment.fulfilled, (state, action) => {
        state.paymentVerificationStatus = "succeeded";
        state.paymentVerificationError = null;
        state.order = action.payload.order;
      })

      .addCase(recoverPayment.rejected, (state, action) => {
        state.paymentVerificationStatus = "failed";
        state.paymentVerificationError =
          action.payload?.message || "Payment recovery failed.";
      });
  },
});

export const { clearOrder } = orderSlice.actions;

export default orderSlice.reducer;
