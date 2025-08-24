// import { createSlice } from "@reduxjs/toolkit";
// import {
//   loginUser,
//   logoutUser,
//   fetchUserProfile,
//   registerUser,
// } from "../Actions/userActions.jsx";

// const userSlice = createSlice({
//   name: "user",
//   initialState: {
//     id: null,
//     name: null,
//     email: null,
//     phoneNumber: null,
//     sessionId: null,
//     isAdmin: false,
//     isAuthenticated: false,
//     status: "idle",
//     error: null,
//   },
//   reducers: {},
//   extraReducers: (builder) => {
//     builder
//       // ✅ Handle Login
//       .addCase(loginUser.fulfilled, (state, action) => {
//         if (!action.payload) return; // ✅ Prevent errors if payload is null

//         const { id, name, email, sessionId, isAdmin } = action?.payload?.user || {};
//         state.id = id || null;
//         state.name = name || null;
//         state.email = email || null;
//         state.phoneNumber = phoneNumber || null;
//         state.sessionId = sessionId || null;
//         state.isAdmin = isAdmin || false;
//         state.isAuthenticated = true;
//         state.status = "succeeded";
//       })
//       .addCase(loginUser.rejected, (state, action) => {
//         state.status = "failed";
//         state.error = action.payload || "Login failed";
//       })

//       // ✅ Handle Logout
//       .addCase(logoutUser.fulfilled, (state) => {
//         return {
//           ...state,
//           id: null,
//           name: null,
//           email: null,
//             phoneNumber: null,
//           sessionId: null,
//           isAdmin: false,
//           isAuthenticated: false,
//           status: "idle",
//         };
//       })

//       .addCase(fetchUserProfile.fulfilled, (state, action) => {
//         console.log("🔹 User Profile Fetched (from API):", action.payload);

//         if (!action.payload) {
//           console.warn("⚠️ No user found, switching to silent user mode.");
//           return {
//             ...state,
//             id: null,
//             name: null,
//             email: null,
//             phoneNumber: null,
//             sessionId: null,
//             isAdmin: false,
//             isAuthenticated: false,
//             status: "idle",
//           };
//         }

//         const { id, name, email, sessionId, isAdmin, phoneNumber } = action.payload || {};
//         state.id = id || null;
//         state.name = name || null;
//         state.email = email || null;
//         state.phoneNumber = phoneNumber || null;
//         state.sessionId = sessionId || null;
//         state.isAdmin = isAdmin || false;
//         state.isAuthenticated = true;
//         state.status = "succeeded";

//         console.log("✅ Redux Updated State (After Fetch Profile):", state);
//       })

//       .addCase(fetchUserProfile.rejected, (state, action) => {
//         state.status = "failed";
//         state.error = action.payload || "Failed to fetch user profile";
//       })

//       // ✅ Handle Register User
//       .addCase(registerUser.fulfilled, (state) => {
//         state.status = "succeeded";
//       })
//       .addCase(registerUser.rejected, (state, action) => {
//         state.status = "failed";
//         state.error = action.payload?.message || "Registration failed";
//       });
//   },
// });


// export default userSlice.reducer;



import { createSlice } from "@reduxjs/toolkit";
import {
  loginUser,
  logoutUser,
  fetchUserProfile,
  registerUser,
} from "../Actions/userActions.jsx";

const userSlice = createSlice({
  name: "user",
  initialState: {
    id: null,
    name: null,
    email: null,
    phoneNumber: null,
    sessionId: null,
    isAdmin: false,
    isAuthenticated: false,
    status: "idle",
    error: null,
    isInitialized: false, // ✅ add this
  },
  reducers: {
    clearErrors: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // ✅ Handle Login
      .addCase(loginUser.fulfilled, (state, action) => {
        if (!action.payload) return;

        const { id, name, email, sessionId, isAdmin, phoneNumber } = action?.payload?.user || {};
        state.id = id || null;
        state.name = name || null;
        state.email = email || null;
        state.phoneNumber = phoneNumber || null;
        state.sessionId = sessionId || null;
        state.isAdmin = isAdmin || false;
        state.isAuthenticated = true;
        state.status = "succeeded";
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Login failed";
      })

      // ✅ Handle Logout
      .addCase(logoutUser.fulfilled, (state) => {
        return {
          ...state,
          id: null,
          name: null,
          email: null,
          phoneNumber: null,
          sessionId: null,
          isAdmin: false,
          isAuthenticated: false,
          status: "idle",
          isInitialized: true, // ✅ Important: still mark as initialized on logout
        };
      })

      // ✅ Handle Fetch User Profile
      .addCase(fetchUserProfile.fulfilled, (state, action) => {
        const payload = action.payload;
      
        // Check if payload is missing or doesn't contain essential user info
        if (!payload || !payload.id || !payload.email) {
          console.warn("⚠️ Silent user.");
          state.isInitialized = true;
          state.isAuthenticated = false; // Not authenticated
          return;
        }
      
        // Safe to assume valid authenticated user
        const { id, name, email, sessionId, isAdmin, phoneNumber } = payload;
        state.id = id;
        state.name = name || null;
        state.email = email || null;
        state.phoneNumber = phoneNumber || null;
        state.sessionId = sessionId || null;
        state.isAdmin = isAdmin || false;
        state.isAuthenticated = true;
        state.status = "succeeded";
        state.isInitialized = true;
      })
      
      .addCase(fetchUserProfile.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Failed to fetch user profile";
        state.isInitialized = true; // ✅ still mark as complete to proceed with routing
      })

      // ✅ Handle Register
      .addCase(registerUser.fulfilled, (state) => {
        state.status = "succeeded";
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload?.message || "Registration failed";
      });
  },
});

export const { clearErrors } = userSlice.actions; // ✅ Export the action to clear errors

export default userSlice.reducer;
