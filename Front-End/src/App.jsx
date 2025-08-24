// import { Route, Routes } from "react-router-dom"
// import "./global.css"
// import Home from "./pages/home.jsx"
// import ProductListing from "./pages/product-listing.jsx"
// import Signup from "./pages/signup.jsx"
// import Login from "./pages/login.jsx"

// function App() {

//   return (
//     <>
//     <Routes>
//       <Route path="/" element={<Home/>} />
//       <Route path="/product-listing" element={<ProductListing/>} />
//       <Route path="/login" element={<Login/>} />
//       <Route path="/signup" element={<Signup/>} />
//     </Routes>
//     </>
//   )
// }

// export default App


import { Route, Routes } from "react-router-dom"
import "./global.css"
import Home from "./pages/home.jsx"
import ProductListing from "./pages/product-listing.jsx"
import Signup from "./pages/signup.jsx"
import Login from "./pages/login.jsx"
import { useEffect } from "react"
import { useDispatch, useSelector } from "react-redux"
import { fetchUserProfile } from "./redux/Actions/userActions.jsx"
import { fetchCartItems } from "./redux/Actions/cartActions.jsx"
import Cart from "./pages/cart.jsx"
import SearchDetails from "./pages/search.jsx"
import Admin from "./pages/admin.jsx"

function App() {
  const dispatch = useDispatch();
  const isInitialized = useSelector((state) => state.user.isInitialized);

  useEffect(() => {
    dispatch(fetchUserProfile());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialized) {
      dispatch(fetchCartItems());
    }
  }, [isInitialized, dispatch]);

  if (!isInitialized) {
    return <div>Loading...</div>; // 🔄 You can style or replace this as needed
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/product-listing" element={<ProductListing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/cart" element={<Cart/>} />
      <Route path="/admin" element={<Admin/>} />
      <Route path="/search-details/:query" element={<SearchDetails />} />
    </Routes>
  );
}

export default App;
