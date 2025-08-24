import { createAsyncThunk } from "@reduxjs/toolkit";
import API from "../../utils/axios.jsx";

const API_URL = "/cart"; // Base URL handled by API instance



// Async thunk to fetch cart items
export const fetchCartItems = createAsyncThunk(
  "cart/fetchCartItems",
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get(API_URL);
      return response.data.cartItems;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchCartSummary = createAsyncThunk(
    "cart/fetchCartSummary",
    async (_, { rejectWithValue }) => {
      try {
        const response = await API.get(`${API_URL}/summary`);
        return response.data;
      } catch (error) {
        return rejectWithValue(error.response.data);
      }
    }
  );


  // ✅ Add to Cart Action
export const addToCart = createAsyncThunk(
    "cart/addToCart",
    async ({ productId, weight, quantity}, { rejectWithValue }) => {
      try {
        const response = await API.post(`${API_URL}/add`, { productId, weight, quantity }, {
          headers: {
            "Content-Type": "application/json",
          },
        });
        
        console.log("API Response:", response.data);
        return response.data;
      } catch (error) {
        return rejectWithValue(
          error.response?.data || "Failed to add item to cart"
        );
      }
    }
  );
  
  export const updateCartItem = createAsyncThunk(
    "cart/updateCartItem",
    async ({ productId, weight, quantity }, { rejectWithValue }) => {
      try {
        const response = await API.put(`${API_URL}/update/${productId}`, { weight, quantity }, {
          headers: {
            "Content-Type": "application/json",
          },
        });
  
        return response.data; // This will return `{ cart, cartItem }`
      } catch (error) {
        return rejectWithValue(
          error.response?.data || "Failed to update cart item"
        );
      }
    }
  );

  export const removeCartItem = createAsyncThunk(
    "cart/removeCartItem",
    async ({ productId, weight }, { rejectWithValue }) => {
      try {
        const response = await API.put(`${API_URL}/remove/${productId}`,{ weight },{
          headers: {
            "Content-Type": "application/json",
          },
        });
  
        return response.data;
      } catch (error) {
        return rejectWithValue(
          error.response?.data || "Failed to remove item from cart"
        );
      }
    }
  );