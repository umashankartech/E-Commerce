import { createAsyncThunk } from "@reduxjs/toolkit";
import API from "../../utils/axios.jsx";

export const checkoutOrder = createAsyncThunk(
  "order/checkoutOrder",
  async (addressId, { rejectWithValue }) => {
    try {
      const response = await API.post(
        "/orders/checkout",
        { addressId },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to create order");
    }
  },
);

export const getOrderById = createAsyncThunk(
  "order/getOrderById",
  async (orderId, { rejectWithValue }) => {
    try {
      const response = await API.get(`/orders/${orderId}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch order");
    }
  },
);

export const fetchOrders = createAsyncThunk(
  "order/fetchOrders",
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get("/orders");

      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch orders");
    }
  },
);

export const createPaymentOrder = createAsyncThunk(
  "order/createPaymentOrder",
  async (orderId, { rejectWithValue }) => {
    try {
      const response = await API.post(
        "/orders/create-payment-order",
        { orderId },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create payment order",
      );
    }
  },
);

export const verifyPayment = createAsyncThunk(
  "order/verifyPayment",
  async (
    { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature },
    { rejectWithValue },
  ) => {
    try {
      const response = await API.post(
        "/orders/verify-payment",
        {
          orderId,
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to verify payment",
      );
    }
  },
);

export const recoverPayment = createAsyncThunk(
  "order/recoverPayment",
  async (orderId, { rejectWithValue }) => {
    try {
      const response = await API.post(
        "/orders/recover-payment",
        { orderId },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to recover payment",
      );
    }
  },
);
