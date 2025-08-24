import { createAsyncThunk } from "@reduxjs/toolkit";
import API, { setAccessToken } from "../../utils/axios";

const USER_API_URL = "/user";

// ✅ Register User
export const registerUser = createAsyncThunk(
  "user/registerUser",
  async ({ name, email, password, phoneNumber }, { rejectWithValue }) => {
    try {
      const response = await API.post(`${USER_API_URL}/register`, {
        name,
        email,
        password,
        phoneNumber,
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Registration failed");
    }
  }
);

// ✅ Login User
export const loginUser = createAsyncThunk(
  "user/loginUser",
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await API.post(`${USER_API_URL}/login`, {
        email,
        password,
      });
      const { accessToken } = response.data;

      if (accessToken) {
        setAccessToken(accessToken); // ✅ Store access token in Axios headers
      }

      // Store access token in memory (handled by Axios Interceptor)
      return response.data; 
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Login failed");
    }
  }
);

export const logoutUser = createAsyncThunk(
  "user/logoutUser",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const response = await API.get(`${USER_API_URL}/logout`);

      if (response.status === 200) {
        // ✅ Check if logout was successful
        setAccessToken(null);
      }
    } catch (error) {
      console.error("Logout error", error);
      return rejectWithValue(error.response?.data || "Logout failed");
    }
  }
);


export const fetchUserProfile = createAsyncThunk(
    "user/fetchUserProfile",
    async (_, { rejectWithValue }) => {
      try {
        const response = await API.get(`${USER_API_URL}/profile`);
        console.log("🔹 Fetched User Profile from Backend:", response.data);
  
        if (!response.data.user) {
          console.warn(" No logged-in user found, running in silent mode.");
          return null; // ✅ Explicitly return `null`
        }
  
        // ✅ If a new access token is returned, update it
        if (response.data.accessToken) {
          console.log("✅ New Access Token Received:", response.data.accessToken);
          setAccessToken(response.data.accessToken);
        }
  
        console.log("✅ Returning User Data to Redux:", response.data.user);
        return response.data.user;
      } catch (error) {
        console.error("❌ Error in fetchUserProfile:", error);
        return rejectWithValue(error.response?.data || "Failed to fetch user profile");
      }
    }
  );