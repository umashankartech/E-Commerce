import axios from "axios";
import { getSessionId } from "./initSession.jsx";

// ✅ Store access token in memory (not localStorage for security)
let accessToken = null;

// ✅ Function to retrieve or store the pincode in sessionStorage
export const getPincode = () => {
  return sessionStorage.getItem("pincode") || "100001"; // Default pincode if none is set
};

export const setPincode = (pincode) => {
  sessionStorage.setItem("pincode", pincode);
};

// ✅ Create Axios instance with default settings
const API = axios.create({
  baseURL: "http://localhost:8000", // Backend URL
  withCredentials: true, // ✅ Send cookies (for refresh token)
});

// ✅ Request Interceptor: Add Authorization Header, session ID, and pincode
API.interceptors.request.use((config) => {
  const sessionId = getSessionId(); // ✅ Retrieve session ID from sessionStorage
  const pincode =  config.headers["pincode"] || getPincode();  // ✅ Retrieve pincode from sessionStorage

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`; // ✅ Add the access token to headers
  }
  if (sessionId) {
    config.headers["session-id"] = sessionId; // ✅ Add the session ID to headers
  }
  if (pincode) {
    config.headers["pincode"] = pincode; // ✅ Add the pincode to headers
  }

  return config;
});

// ✅ Response Interceptor: Handle Expired Tokens Automatically
API.interceptors.response.use(
  (response) => response, // ✅ Return response normally if no error
  async (error) => {
    const originalRequest = error.config;

    // ✅ If access token is expired (status 403), request a new one using refresh token
    if (error.response?.status === 403 && !originalRequest._retry) {
      originalRequest._retry = true; // Mark request as retried

      try {
        // ✅ Refresh token request
        const { data } = await axios.post(
          "http://localhost:8000/user/refreshToken",
          {},
          { withCredentials: true } // ✅ Send cookies (refresh token)
        );

        accessToken = data.accessToken; // ✅ Update token in memory
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        return axios(originalRequest); // ✅ Retry original request with new token
      } catch (refreshError) {
        console.error("Refresh token expired, logging out...");
        accessToken = null;
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ✅ Function to set access token after login
export const setAccessToken = (token) => {
  accessToken = token;
  console.log("Access Token Set:", accessToken);
};

export default API;
