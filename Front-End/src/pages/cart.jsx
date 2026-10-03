import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  removeCartItem,
  updateCartItem,
  fetchCartItems,
  fetchCartSummary,
} from "../redux/Actions/cartActions";
import Layout from "../components/Layout";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "@mui/material";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import { FaTimes } from "react-icons/fa";

const Cart = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { cartItems, total, tax, shippingCharge, grandTotal } = useSelector(
    (state) => state.cart
  );

  const { isAuthenticated } = useSelector(
  (state) => state.user
);


  const handleProceedToCheckout = () => {
  if (!isAuthenticated) {
    navigate("/login", {
      state: {
        from: "/checkout",
      },
    });
    return;
  }

  navigate("/checkout");
};

  useEffect(() => {
    dispatch(fetchCartItems());
    dispatch(fetchCartSummary());
  }, [dispatch]);

  const confirmRemoveItem = (item) => {
    Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, remove it!",
      cancelButtonText: "Cancel",
      customClass: {
        popup: "swal2-pink",
        confirmButton: "swal2-confirm-pink",
        cancelButton: "swal2-cancel-pink",
      },
    }).then((result) => {
      if (result.isConfirmed) {
        dispatch(
          removeCartItem({ productId: item.productId, weight: item.weight })
        );
        Swal.fire({
          title: "Removed!",
          text: "Item has been removed from your cart.",
          icon: "success",
          customClass: {
            popup: "swal2-pink",
            confirmButton: "swal2-confirm-pink",
          },
          confirmButtonText: "Okay",
        });
      }
    });
  };
  

  const handleIncreaseQuantity = (item) => {
    dispatch(
      updateCartItem({
        productId: item.productId,
        weight: item.weight,
        quantity: item.quantity + 1,
      })
    );
  };

  const handleDecreaseQuantity = (item) => {
    if (item.quantity > 1) {
      dispatch(
        updateCartItem({
          productId: item.productId,
          weight: item.weight,
          quantity: item.quantity - 1,
        })
      );
    }
  };

  return (
    <Layout>
      <div className="">

      <Container>
        <div className="container mx-auto py-8 px-4">
          {cartItems.length !== 0 && (
            <h2 className="text-3xl font-bold mb-6">Shopping Cart</h2>
          )}

          {cartItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center mt-20 animate-fade-in">
              <img
                src="https://cdn-icons-png.flaticon.com/512/2038/2038854.png"
                alt="Empty Cart"
                className="w-40 h-40 mb-6 animate-bounce"
                />
              <h3 className="text-2xl font-bold text-gray-800 mb-2">
                Oops! Your cart is empty 🛒
              </h3>
              <p className="text-gray-500 mb-6">
                Looks like you haven't added anything yet.
              </p>
              <Link to="/product-listing">
                <div className="px-6 py-3 bg-pink-600 text-white rounded-full text-lg font-semibold hover:bg-pink-700 transition">
                  Go to Shop
                </div>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 🛒 Cart Items Section */}
              <div className="lg:col-span-2 space-y-8">
                {cartItems.map((item) => (
                  <motion.div
                    key={`${item.productId}-${item.weight}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="relative flex flex-col sm:flex-row items-center justify-between gap-6 p-4 bg-white rounded-xl shadow-md"
                  >
                    {/* ❌ Cross Icon */}
                    <button
                      onClick={() => confirmRemoveItem(item)}
                      title="Remove item"
                      className="absolute top-2 right-2 p-2 rounded-full hover:bg-red-100 text-gray-500 hover:text-red-600 transition cursor-pointer"
                    >
                      <FaTimes size={18} />
                    </button>

                    <div className="flex items-center w-full sm:w-1/2">
                      <img
                        src={`http://localhost:8000/${item.image}`}
                        alt={item.name}
                        className="w-24 h-24 object-cover rounded-md"
                      />
                      <div className="ml-4">
                        <p className="text-lg font-semibold">{item.name}</p>
                        <p className="text-gray-600">
                          Weight: {item.weight} kg
                        </p>
                        <p className="text-gray-800 font-bold">₹ {item.cost}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-center sm:justify-end w-full sm:w-1/2 flex-wrap gap-3">
                      {/* 💖 Quantity Buttons */}
                      <div className="flex items-center  bg-pink-500 rounded-full px-5 py-2 shadow-md hover:shadow-lg transition-all">
                        <button
                          onClick={() => handleDecreaseQuantity(item)}
                          className="text-white text-xl font-bold px-2 hover:scale-110 transition cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-white text-lg font-semibold px-4">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => handleIncreaseQuantity(item)}
                          className="text-white text-xl font-bold px-2 hover:scale-110 transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* 📦 Order Summary Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="h-fit sticky top-28 self-start p-6 rounded-2xl bg-white shadow-lg border border-pink-200"
              >
                <h3 className="text-2xl font-bold mb-4">Order Summary</h3>

                <div className="flex justify-between items-center mb-2">
                  <p className="text-lg">Subtotal:</p>
                  <p className="text-lg font-medium">₹ {total}</p>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <p className="text-lg">Tax:</p>
                  <p className="text-lg font-medium">₹ {tax}</p>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <p className="text-lg">Shipping:</p>
                  <p className="text-lg font-medium">₹ {shippingCharge}</p>
                </div>

                <hr className="my-4" />

                <div className="flex justify-between items-center mb-4">
                  <p className="text-lg font-semibold">Total:</p>
                  <p className="text-xl font-bold text-green-700">
                    ₹ {grandTotal}
                  </p>
                </div>

                  <button
    onClick={handleProceedToCheckout}
    className="w-full bg-pink-600 text-white py-3 cursor-pointer rounded-md text-lg font-semibold hover:bg-pink-700 transition"
  >
    Proceed to Checkouts
  </button>
              </motion.div>
            </div>
          )}
        </div>
      </Container>
                </div>
    </Layout>
  );
};

export default Cart;
