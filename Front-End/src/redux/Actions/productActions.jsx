import { createAsyncThunk } from "@reduxjs/toolkit";
import API from "../../utils/axios.jsx";

const API_URL = "/products"; // Base URL handled by API instance

// ✅ Fetch Products
export const fetchProducts = createAsyncThunk(
  "products/fetchProducts",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await API.get(API_URL, {
        params,
      });
      console.log(response.data);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Something went wrong"
      );
    }
  }
);

// 🔹 Add Product
export const addProduct = createAsyncThunk(
  "products/addProduct",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await API.post(`${API_URL}/addProduct`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to add product");
    }
  }
);

// Update Product
export const updateProduct = createAsyncThunk(
  "products/updateProduct",
  async ({ productId, formData }, { rejectWithValue }) => {
    try {
      const response = await API.put(
        `${API_URL}/updateProduct/${productId}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data || productId;
    } catch (error) {
      console.log(error);
      return rejectWithValue(
        error.response?.data || "Failed to update product"
      );
    }
  }
);

// 🔹 Delete Product
export const deleteProduct = createAsyncThunk(
  "products/deleteProduct",
  async (productId, { rejectWithValue }) => {
    try {
      const response = await API.put(`${API_URL}/deleteProduct/${productId}`, null, {
      });
      return response.data || productId;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to delete product"
      );
    }
  }
);
