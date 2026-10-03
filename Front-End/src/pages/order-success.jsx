import React, { useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { Container } from "@mui/material";
import { FaCheckCircle } from "react-icons/fa";
import Layout from "../components/Layout";
import { getOrderById } from "../redux/Actions/orderActions.jsx";

const OrderSuccess = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { orderId } = useParams();

  const { order, status } = useSelector((state) => state.order);

  useEffect(() => {
    if (!order && orderId) {
      dispatch(getOrderById(orderId));
    }
  }, [order, orderId, dispatch]);

  if (status === "loading") {
  return (
    <Layout>
      <Container>
        <div className="py-16 text-center">
          <h2 className="text-2xl font-bold text-gray-800">
            Loading order details...
          </h2>
        </div>
      </Container>
    </Layout>
  );
} 

  if (!order) {
    return (
      <Layout>
        <Container>
          <div className="py-16 text-center">
            <h2 className="text-2xl font-bold text-gray-800">
              Order details not found
            </h2>

            <button
              onClick={() => navigate("/orders")}
              className="mt-6 px-6 py-3 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 cursor-pointer"
            >
              Go to My Orders
            </button>
          </div>
        </Container>
      </Layout>
    );
  }

  return (
    <Layout>
      <Container>
        <div className="max-w-xl mx-auto py-16 px-4 text-center">
          <FaCheckCircle className="mx-auto text-green-500 text-6xl mb-6" />

          <h1 className="text-3xl font-bold text-gray-800">
            Order Placed Successfully!
          </h1>

          <p className="text-gray-500 mt-3">
            Your payment has been verified successfully.
          </p>

          <div className="mt-8 bg-white rounded-2xl shadow-md border border-pink-100 p-6 text-left">
            <div className="flex justify-between mb-3">
              <span className="text-gray-500">Order ID</span>
              <span className="font-semibold text-gray-800">
                #{order.id}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Amount</span>
              <span className="font-semibold text-gray-800">
                ₹{Number(order.grandTotal).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
            <button
              onClick={() => navigate("/orders")}
              className="px-6 py-3 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 cursor-pointer"
            >
              View My Orders
            </button>

            <button
              onClick={() => navigate("/product-listing")}
              className="px-6 py-3 border border-pink-600 text-pink-600 rounded-full font-semibold hover:bg-pink-50 cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </Container>
    </Layout>
  );
};

export default OrderSuccess;