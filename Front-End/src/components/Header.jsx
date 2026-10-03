import { Container, Drawer } from "@mui/material";
import { useState } from "react";
import useMediaQuery from "../utils/isMobile.jsx";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { motion, AnimatePresence } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import Pincode from "./Pincode.jsx";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import PersonIcon from "@mui/icons-material/Person";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import { Link } from "react-router-dom";
import { logoutUser } from "../redux/Actions/userActions.jsx";
import { fetchCartItems } from "../redux/Actions/cartActions.jsx";
import LiveSearchOverlay from "./LiveSearch";

const Header = () => {
  const dispatch = useDispatch();
  const { value: pincode } = useSelector((state) => state.pincode);
  const cartItems = useSelector((state) => state.cart.cartItems);
  const user = useSelector((state) => state.user);
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [showPincode, setShowPincode] = useState(false);
  const [showHam, setShowHam] = useState(false);
  const [showSearchOverlay, setShowSearchOverlay] = useState(false);

  const handlelogout = () => {
    dispatch(logoutUser()).then(() => {
      dispatch(fetchCartItems());
    });
  };


  return (
    <>
      <header className="sticky top-0 z-50 h-[100px] shadow-md bg-[#F5F3F1]">
        <Container>
          {isMobile ? (
            <nav className="flex justify-between">
              <button onClick={() => setShowHam(!showHam)}>
                <img src="/images/ham.svg" alt="ham" className="w-[60px]" />
              </button>
              <img src="/images/Logo.svg" alt="logo" />

              <div className="flex gap-x-5 pr-2">
              {/* <img
                src="/images/search.svg"
                alt="search"
                className="w-6 cursor-pointer"
                onClick={() => setShowSearchOverlay(true)} // 🔥 Open search overlay
              /> */}
                <SearchIcon
                  className="text-white cursor-pointer"
                  onClick={() => setShowSearchOverlay(true)}
                />

                <div className="relative flex items-center justify-center">
                  <Link to="/cart">
                    {/* <img src="./images/cart.svg" alt="cart" className="w-6" /> */}
                    <ShoppingCartIcon className="text-white" />
                    {cartItems.length > 0 && (
                      <p className="absolute top-5 -right-2 bg-pink-600 px-2 rounded-full text-white">
                        {cartItems.length}
                      </p>
                    )}
                  </Link>
                </div>
              </div>
            </nav>
          ) : (
            <nav className="flex justify-between">
              <ul className="flex items-center gap-8 text-[16px] font-normal text-black">
                <li className="cursor-pointer">
                  <Link to="/product-listing">Shop</Link>
                </li>
                <li className="cursor-pointer">Gifting</li>
                <li className="cursor-pointer">Corporates</li>
                <li className="cursor-pointer">About Us</li>
              </ul>

              <div className="cursor-pointer">
                <Link to="/">
                  <img
                    src="/images/Lego.png"
                    alt="logo"
                    className="w-[100px] h-[100px] rounded-full"
                  />
                </Link>
              </div>

              <ul className="flex items-center gap-8  text-black">
                <li
                  className="flex items-center cursor-pointer"
                  onClick={() => setShowPincode(!showPincode)}
                >
                  {/* <img src="/images/location.svg" alt="location" /> */}
                  <LocationOnIcon className="text-black" />
                  <div>
                    <p className=" text-[12px]">Delivering to</p>
                    <p className="text-[14px] flex items-center">
                      {pincode}
                      <KeyboardArrowDownIcon />
                    </p>
                  </div>
                </li>
                <li
                  className="flex items-center gap-1 cursor-pointer"
                  onClick={() => setShowSearchOverlay(true)} // 🔥 Open search overlay
                >
                  {/* <img src="/images/search.svg" alt="search" /> */}
                  <SearchIcon className="text-black" />
                  <p className="text-[16px] font-normal">Search</p>
                </li>
                <li className="flex items-center gap-2 relative group cursor-pointer">
                  {/* <img src="/images/profile.svg" alt="profile" /> */}
                  <PersonIcon className="text-black" />
                  <p className="text-[16px] font-normal">Profile</p>
                  <ul className="absolute top-6 bg-white text-black p-4 shadow-lg rounded-lg text-[14px] font-normal w-fit prof hidden group-hover:block">
                    <li className="py-2 px-2">
                      {!user.isAuthenticated && (
                        <Link to="/login">Login/Sign-Up</Link>
                      )}
                    </li>
                    {user.isAuthenticated && (
                      <li className="py-2 px-2">Hello {user.name}</li>
                    )}
                      {user.isAuthenticated && (
                        <Link to="/orders"><li className="py-2 px-2">Orders</li></Link>
                      )}
                    {user.isAuthenticated && (
                      <Link to="/addresses">
                        <li className="py-2 px-2">Addresses</li>
                      </Link>
                    )}
                    <li className="py-2 px-2">Support</li>
                    <Link to="/admin"><li className="py-2 px-2">Admin</li></Link>
                    {user.isAuthenticated && (
                      <li className="py-2 px-2" onClick={handlelogout}>
                        Logout
                      </li>
                    )}
                  </ul>
                </li>
                <Link to="/cart">
                  <li className="flex items-center gap-2 relative cursor-pointer">
                    {/* <img src="/images/cart.svg" alt="cart" /> */}
                    <ShoppingCartIcon className="text-black" />
                    <p className="text-[16px] font-normal">Cart</p>
                    {cartItems.length > 0 && (
                      <p className="absolute -top-3 right-6 bg-pink-600 px-2 rounded-full text-white">
                        {cartItems.length}
                      </p>
                    )}
                  </li>
                </Link>
              </ul>
            </nav>
          )}
        </Container>
      </header>

      {/* 🔥 Search Overlay */}
      <AnimatePresence>
        {showSearchOverlay && (
          <motion.div
            key="search-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[100] bg-white"
          >
            <LiveSearchOverlay
              handleClose={() => setShowSearchOverlay(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🔥 Pincode Modal */}
      <AnimatePresence>
        {showPincode && (
          <motion.div
            key="pincode-modal"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              backgroundColor: "rgba(0,0,0,0.3)",
              zIndex: 1000,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Pincode setShowPincode={setShowPincode} />
          </motion.div>
        )}
      </AnimatePresence>
      <Drawer anchor="bottom" open={showHam} onClose={() => setShowHam(false)}>
        <div className="bg-[#F5F3F1] w-[100vw] h-[100vh] z-50">
          <div className="flex justify-between items-center p-4">
            <img src="/images/Logo.svg" alt="logo" />
            <CloseIcon
              onClick={() => setShowHam(!showHam)}
              className="cursor-pointer close"
            />
          </div>
        </div>
      </Drawer>
    </>
  );
};

export default Header;

