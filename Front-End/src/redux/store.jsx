import { configureStore } from "@reduxjs/toolkit";
import productReducer from "./slices/productSlice";
import userReducer from "./slices/userSlice.jsx";
import cartReducer from "./slices/cartSlice.jsx";
import pincodeReducer from "./slices/pincodeSlice.jsx";

const store = configureStore({
  reducer: {
    products: productReducer,
    cart: cartReducer,
    user: userReducer,
    pincode: pincodeReducer,
  },
});

export default store;
