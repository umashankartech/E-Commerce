import { configureStore } from "@reduxjs/toolkit";
import productReducer from "./slices/productSlice";
import userReducer from "./slices/userSlice.jsx";
import cartReducer from "./slices/cartSlice.jsx";
import pincodeReducer from "./slices/pincodeSlice.jsx";
import addressReducer from "./slices/addressSlice.jsx";
import checkoutReducer from "./slices/checkoutSlice.jsx";
import orderReducer from "./slices/orderSlice.jsx";

const store = configureStore({
  reducer: {
    products: productReducer,
    cart: cartReducer,
    user: userReducer,
    pincode: pincodeReducer,
    address: addressReducer,
    checkout: checkoutReducer,
    order: orderReducer,
  },
});

export default store;
