import { createSlice } from "@reduxjs/toolkit";
import {
  addToCart,
  fetchCartItems,
  fetchCartSummary,
  removeCartItem,
  updateCartItem,
} from "../Actions/cartActions";

const cartSlice = createSlice({
  name: "cart",
  initialState: {
    cartItems: [],
    total: 0,
    tax: 0,
    shippingCharge: 0,
    grandTotal: 0,
    status: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCartSummary.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchCartSummary.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.total = action.payload.cart.totalCost || 0;
        state.tax = action.payload.cart.tax || 0;
        state.shippingCharge = action.payload.cart.shippingCharge || 0;
        state.grandTotal = action.payload.cart.finalTotal || 0;
      })
      .addCase(fetchCartSummary.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addCase(fetchCartItems.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchCartItems.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.cartItems = action.payload;

      })
      .addCase(fetchCartItems.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      // Add to Cart
      .addCase(addToCart.pending, (state) => {
        state.status = "loading";
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        state.status = "succeeded";

        // Append new cart item to the existing cart items
        state.cartItems = [...state.cartItems, action.payload.cartItem];

        // Update summary values from the cart object
        state.total = action.payload.cart.totalCost || 0;
        state.tax = action.payload.cart.tax || 0;
        state.shippingCharge = action.payload.cart.shippingCharge || 0;
        state.grandTotal = action.payload.cart.finalTotal || 0;
      })
      .addCase(addToCart.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      // ✅ Update Cart Item
      .addCase(updateCartItem.pending, (state) => {
        state.status = "loading";
      })
      .addCase(updateCartItem.fulfilled, (state, action) => {
        state.status = "succeeded";

        // Find and replace the updated cart item
        state.cartItems = state.cartItems.map((item) =>
          item.id === action.payload.cartItem.id
            ? action.payload.cartItem
            : item
        );

        // Update summary values from the cart object
        state.total = action.payload.cart.totalCost || 0;
        state.tax = action.payload.cart.tax || 0;
        state.shippingCharge = action.payload.cart.shippingCharge || 0;
        state.grandTotal = action.payload.cart.finalTotal || 0;
      })
      .addCase(updateCartItem.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      // 🔹 Remove Cart Item
      .addCase(removeCartItem.pending, (state) => {
        state.status = "loading";
      })
      .addCase(removeCartItem.fulfilled, (state, action) => {
        state.status = "succeeded";

        // Remove the item from cartItems array
        state.cartItems = state.cartItems.filter(
          (item) =>
            !(
              item.productId === action.payload.cartItem.productId &&
              item.weight === action.payload.cartItem.weight
            )
        );

        // Update summary values
        state.total = action.payload.cart.totalCost || 0;
        state.tax = action.payload.cart.tax || 0;
        state.shippingCharge = action.payload.cart.shippingCharge || 0;
        state.grandTotal = action.payload.cart.finalTotal || 0;
      })
      .addCase(removeCartItem.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      });
  },
});

export default cartSlice.reducer;
