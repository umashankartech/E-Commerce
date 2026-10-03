import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Container } from "@mui/material";
import { motion } from "framer-motion";
import {
  FaPlus,
  FaMapMarkerAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaShieldAlt,
  FaArrowRight,
} from "react-icons/fa";

import Layout from "../components/Layout";
import AddressCard from "../components/AddressCard";
import AddressFormModal from "../components/AddressFormModal";
import {
  checkoutOrder,
  createPaymentOrder,
  verifyPayment,
  recoverPayment,
} from "../redux/Actions/orderActions.jsx";
import loadRazorpayScript from "../utils/loadRazorpay.jsx";
import {
  fetchAddresses,
  addAddress,
} from "../redux/Actions/addressActions.jsx";

import { validateCheckout } from "../redux/Actions/checkoutActions.jsx";
import { setSelectedAddress } from "../redux/slices/checkoutSlice.jsx";
import { fetchCartItems } from "../redux/Actions/cartActions.jsx";

const Checkout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isAuthenticated } = useSelector((state) => state.user);

  const { addresses, status: addressStatus } = useSelector(
    (state) => state.address,
  );

  const { cartItems } = useSelector((state) => state.cart);

  const {
    selectedAddressId,
    checkoutSummary,
    unavailableItems,
    status: checkoutStatus,
    error: checkoutError,
    validated,
  } = useSelector((state) => state.checkout);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentVerificationFailed, setPaymentVerificationFailed] =
    useState(false);
  const [paymentOrder, setPaymentOrder] = useState(null);

  // --------------------------------------------------
  // Authentication
  // --------------------------------------------------

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", {
        state: {
          from: "/checkout",
        },
        replace: true,
      });
    }
  }, [isAuthenticated, navigate]);

  // --------------------------------------------------
  // Fetch addresses
  // --------------------------------------------------

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchAddresses());
    }
  }, [isAuthenticated, dispatch]);

  // --------------------------------------------------
  // Automatically select default address
  // --------------------------------------------------

  useEffect(() => {
    if (addresses.length === 0) return;

    const addressExists = addresses.some(
      (address) => address.id === selectedAddressId,
    );

    if (!addressExists) {
      const defaultAddress = addresses.find((address) => address.isDefault);

      const addressToSelect = defaultAddress || addresses[0];

      dispatch(setSelectedAddress(addressToSelect));
    }
  }, [addresses, selectedAddressId, dispatch]);

  // --------------------------------------------------
  // Validate selected address
  // --------------------------------------------------

  useEffect(() => {
    if (!selectedAddressId) return;

    dispatch(validateCheckout(selectedAddressId));
  }, [selectedAddressId, dispatch]);

  // --------------------------------------------------
  // Select address
  // --------------------------------------------------

  const handleSelectAddress = (address) => {
    dispatch(setSelectedAddress(address));
  };

  // --------------------------------------------------
  // Add address
  // --------------------------------------------------

  const handleAddAddress = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleSubmitAddress = async (addressData) => {
    const result = await dispatch(addAddress(addressData));

    if (addAddress.fulfilled.match(result)) {
      const newAddress = result.payload?.address;

      setIsModalOpen(false);

      if (newAddress) {
        dispatch(setSelectedAddress(newAddress));
      }
    }
  };

  const handleRecoverPayment = async () => {
    if (!paymentOrder?.orderId) {
      return;
    }

    try {
      const result = await dispatch(
        recoverPayment(paymentOrder.orderId),
      ).unwrap();

      console.log("Payment recovered successfully:", result);

      setPaymentError("");
      setPaymentVerificationFailed(false);
      setPaymentOrder(null);

      await dispatch(fetchCartItems());

      navigate(`/order-success/${paymentOrder.orderId}`, {
        replace: true,
      });
    } catch (error) {
      console.error("Payment recovery failed:", error);

      setPaymentError(
        error?.message || "We couldn't confirm the payment. Please try again.",
      );
    }
  };

  // --------------------------------------------------
  // Continue to payment
  // --------------------------------------------------

  const handleContinueToPayment = async () => {
    if (!selectedAddressId || !validated || unavailableItems.length > 0) {
      return;
    }

    setPaymentError("");
    setPaymentVerificationFailed(false);
    try {
      const result = await dispatch(checkoutOrder(selectedAddressId)).unwrap();

      const orderId = result.order.id;

      const createdPaymentOrder = await dispatch(
        createPaymentOrder(orderId),
      ).unwrap();

      setPaymentOrder(createdPaymentOrder);

      console.log("Payment order created:", createdPaymentOrder);
      const isLoaded = await loadRazorpayScript();

      if (!isLoaded) {
        console.error("Failed to load Razorpay Checkout.");
        return;
      }
      const options = {
        key: createdPaymentOrder.keyId,
        amount: createdPaymentOrder.amount,
        currency: createdPaymentOrder.currency,
        name: "Shree Mahalakshmi Sweets",
        description: `Payment for Order #${createdPaymentOrder.orderId}`,
        order_id: createdPaymentOrder.razorpayOrderId,

        handler: async function (response) {
          try {
            const verificationResult = await dispatch(
              verifyPayment({
                orderId: createdPaymentOrder.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            ).unwrap();

            console.log("Payment verified successfully:", verificationResult);
            setPaymentError("");
            setPaymentVerificationFailed(false);
            setPaymentOrder(null);
            await dispatch(fetchCartItems());
            navigate(`/order-success/${createdPaymentOrder.orderId}`, {
              replace: true,
            });
          } catch (error) {
            console.error("Payment verification failed:", error);

            setPaymentVerificationFailed(true);

            setPaymentError(
              error?.message ||
                "Payment was received, but we couldn't verify it. Please try again.",
            );
          }
        },

        ondismiss: function () {
          console.log("Razorpay checkout closed by user.");
        },

        prefill: {
          name: result.orderedAddress.fullName,
          contact: result.orderedAddress.phoneNumber,
        },
      };
      setPaymentError("");
      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", function (response) {
        console.error("Payment failed:", response.error);

        setPaymentError(
          response.error?.description || "Payment failed. Please try again.",
        );
      });

      razorpay.open();
    } catch (error) {
      console.error("Payment initialization failed:", error);

      setPaymentError(
        error?.message || "Unable to start the payment. Please try again.",
      );
    }
  };

  // --------------------------------------------------
  // Empty cart
  // --------------------------------------------------

  if (cartItems.length === 0) {
    return (
      <Layout>
        <Container>
          <div className="container mx-auto py-16 px-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto text-center bg-white rounded-3xl shadow-lg border border-pink-100 p-10"
            >
              <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-pink-50 flex items-center justify-center">
                <FaMapMarkerAlt className="text-pink-500 text-2xl" />
              </div>

              <h2 className="text-2xl font-bold text-gray-800 mb-3">
                Your cart is empty
              </h2>

              <p className="text-gray-500 mb-6">
                Add some delicious sweets to your cart before proceeding to
                checkout.
              </p>

              <button
                onClick={() => navigate("/product-listing")}
                className="px-7 py-3 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 transition cursor-pointer"
              >
                Continue Shopping
              </button>
            </motion.div>
          </div>
        </Container>
      </Layout>
    );
  }

  const isValidating = checkoutStatus === "loading";

  const canContinue =
    selectedAddressId &&
    validated &&
    unavailableItems.length === 0 &&
    !isValidating;

  return (
    <Layout>
      <Container>
        <div className="container mx-auto py-8 px-4">
          {/* =========================================
              PAGE HEADER
          ========================================= */}

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-11 h-11 rounded-xl bg-pink-100 flex items-center justify-center">
                <FaMapMarkerAlt className="text-pink-600 text-lg" />
              </div>

              <div>
                <h2 className="text-3xl font-bold text-gray-800">Checkout</h2>

                <p className="text-sm text-gray-500">
                  Select your delivery address and review your order
                </p>
              </div>
            </div>

            {/* Checkout steps */}

            <div className="flex items-center gap-2 mt-6 text-sm">
              <div className="flex items-center gap-2 text-pink-600 font-semibold">
                <span className="w-7 h-7 rounded-full bg-pink-600 text-white flex items-center justify-center text-xs">
                  1
                </span>
                Address
              </div>

              <div className="w-10 h-px bg-gray-300" />

              <div className="flex items-center gap-2 text-gray-400">
                <span className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-xs">
                  2
                </span>
                Payment
              </div>

              <div className="w-10 h-px bg-gray-300" />

              <div className="flex items-center gap-2 text-gray-400">
                <span className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-xs">
                  3
                </span>
                Confirmation
              </div>
            </div>
          </motion.div>

          {/* =========================================
              DELIVERY ERROR BANNER
          ========================================= */}

          {(unavailableItems.length > 0 || checkoutError) && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 rounded-2xl border border-red-200 bg-red-50 overflow-hidden"
            >
              <div className="flex items-start gap-4 p-5">
                <div className="w-10 h-10 shrink-0 rounded-full bg-red-100 flex items-center justify-center">
                  <FaExclamationTriangle className="text-red-600" />
                </div>

                <div className="flex-1">
                  <h3 className="font-bold text-red-800 text-lg">
                    Unable to deliver some items
                  </h3>

                  <p className="text-sm text-red-700 mt-1">
                    {checkoutError ||
                      "Some products in your cart cannot be delivered to the selected address."}
                  </p>

                  {unavailableItems.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {unavailableItems.map((item) => (
                        <div
                          key={item.productId}
                          className="bg-white border border-red-100 rounded-xl p-4"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-semibold text-gray-800">
                                {item.name}
                              </p>

                              <p className="text-sm text-red-600 mt-1">
                                {item.reason}
                              </p>
                            </div>

                            <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                              Not deliverable
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-red-600 mt-4">
                    Please select another delivery address or remove the
                    affected item(s) from your cart before continuing.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* =========================================
              MAIN CONTENT
          ========================================= */}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* =======================================
                LEFT - ADDRESS SECTION
            ======================================= */}

            <div className="lg:col-span-2">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="bg-white rounded-3xl shadow-lg border border-pink-100 p-6"
              >
                {/* Section header */}

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">
                      Delivery Address
                    </h3>

                    <p className="text-sm text-gray-500 mt-1">
                      Where should we deliver your sweets?
                    </p>
                  </div>

                  <button
                    onClick={handleAddAddress}
                    className="flex items-center gap-2 px-4 py-2.5 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 transition cursor-pointer shadow-sm"
                  >
                    <FaPlus size={12} />
                    Add Address
                  </button>
                </div>

                {/* Loading */}

                {addressStatus === "loading" && addresses.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-10 h-10 border-4 border-pink-100 border-t-pink-600 rounded-full animate-spin" />

                    <p className="text-sm text-gray-500 mt-4">
                      Loading your addresses...
                    </p>
                  </div>
                )}

                {/* No addresses */}

                {addressStatus !== "loading" && addresses.length === 0 && (
                  <div className="text-center py-12 px-5 border-2 border-dashed border-pink-200 rounded-2xl bg-pink-50/30">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-pink-100 flex items-center justify-center">
                      <FaMapMarkerAlt className="text-pink-500 text-xl" />
                    </div>

                    <h4 className="text-lg font-bold text-gray-800 mb-2">
                      No saved addresses
                    </h4>

                    <p className="text-gray-500 text-sm mb-5">
                      Add a delivery address to continue with your order.
                    </p>

                    <button
                      onClick={handleAddAddress}
                      className="px-6 py-2.5 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 transition cursor-pointer"
                    >
                      Add New Address
                    </button>
                  </div>
                )}

                {/* Address cards */}

                {addresses.length > 0 && (
                  <>
                    <div className="flex items-center gap-2 mb-4">
                      <FaMapMarkerAlt className="text-pink-500" />

                      <span className="text-sm font-semibold text-gray-700">
                        Choose a delivery address
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {addresses.map((address, index) => (
                        <motion.div
                          key={address.id}
                          initial={{
                            opacity: 0,
                            y: 15,
                          }}
                          animate={{
                            opacity: 1,
                            y: 0,
                          }}
                          transition={{
                            duration: 0.3,
                            delay: index * 0.07,
                          }}
                        >
                          <AddressCard
                            address={address}
                            selectable={true}
                            isSelected={selectedAddressId === address.id}
                            showActions={false}
                            onSelect={handleSelectAddress}
                          />
                        </motion.div>
                      ))}
                    </div>
                  </>
                )}

                {/* Validation status */}

                {selectedAddressId && (
                  <div className="mt-6">
                    {isValidating && (
                      <div className="flex items-center gap-3 rounded-xl bg-pink-50 border border-pink-100 px-4 py-3">
                        <div className="w-5 h-5 border-2 border-pink-200 border-t-pink-600 rounded-full animate-spin" />

                        <p className="text-sm font-medium text-pink-700">
                          Checking delivery availability and calculating
                          charges...
                        </p>
                      </div>
                    )}

                    {!isValidating &&
                      validated &&
                      unavailableItems.length === 0 && (
                        <div className="flex items-center gap-3 rounded-xl bg-green-50 border border-green-100 px-4 py-3">
                          <FaCheckCircle className="text-green-600" />

                          <div>
                            <p className="text-sm font-semibold text-green-800">
                              Delivery available
                            </p>

                            <p className="text-xs text-green-700 mt-0.5">
                              Your order can be delivered to this address.
                            </p>
                          </div>
                        </div>
                      )}
                  </div>
                )}

                {/* Security note */}

                <div className="mt-6 pt-5 border-t border-gray-100 flex items-start gap-3">
                  <FaShieldAlt className="text-gray-400 mt-0.5" />

                  <p className="text-xs text-gray-500 leading-relaxed">
                    Your address is used only to calculate delivery
                    availability, shipping charges and taxes for this order.
                  </p>
                </div>
              </motion.div>
            </div>

            {/* =======================================
                RIGHT - ORDER SUMMARY
            ======================================= */}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: 0.15,
              }}
              className="h-fit sticky top-28 self-start"
            >
              <div className="bg-white rounded-3xl shadow-lg border border-pink-100 overflow-hidden">
                {/* Summary header */}

                <div className="px-6 py-5 bg-linear-to-r from-pink-50 to-white border-b border-pink-100">
                  <h3 className="text-xl font-bold text-gray-800">
                    Order Summary
                  </h3>

                  <p className="text-sm text-gray-500 mt-1">
                    {cartItems.length}{" "}
                    {cartItems.length === 1 ? "item" : "items"} in your order
                  </p>
                </div>

                <div className="p-6">
                  {/* Validation loading */}

                  {isValidating ? (
                    <div className="py-8 text-center">
                      <div className="w-9 h-9 mx-auto border-4 border-pink-100 border-t-pink-600 rounded-full animate-spin" />

                      <p className="text-sm text-gray-500 mt-4">
                        Updating your order total...
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-4 text-gray-700">
                        <div className="flex justify-between">
                          <span>Subtotal</span>

                          <span className="font-semibold">
                            ₹{Number(checkoutSummary.total || 0).toFixed(2)}
                          </span>
                        </div>

                        <div className="flex justify-between">
                          <span>Tax</span>

                          <span className="font-semibold">
                            ₹{Number(checkoutSummary.tax || 0).toFixed(2)}
                          </span>
                        </div>

                        <div className="flex justify-between">
                          <span>Shipping</span>

                          <span className="font-semibold">
                            ₹
                            {Number(
                              checkoutSummary.shippingCharge || 0,
                            ).toFixed(2)}
                          </span>
                        </div>

                        {Number(checkoutSummary.extraWeightCharge || 0) > 0 && (
                          <div className="flex justify-between text-sm text-gray-500">
                            <span>Extra weight charge</span>

                            <span>
                              ₹
                              {Number(
                                checkoutSummary.extraWeightCharge,
                              ).toFixed(2)}
                            </span>
                          </div>
                        )}

                        <div className="border-t border-gray-200 pt-4">
                          <div className="flex justify-between items-center">
                            <span className="text-lg font-bold text-gray-800">
                              Grand Total
                            </span>

                            <span className="text-2xl font-bold text-pink-600">
                              ₹
                              {Number(checkoutSummary.grandTotal || 0).toFixed(
                                2,
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Selected address summary */}

                      {selectedAddressId &&
                        addresses.find(
                          (address) => address.id === selectedAddressId,
                        ) && (
                          <div className="mt-5 p-4 rounded-xl bg-gray-50 border border-gray-100">
                            <div className="flex items-center gap-2 mb-2">
                              <FaMapMarkerAlt className="text-pink-500 text-sm" />

                              <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                                Delivering to
                              </span>
                            </div>

                            <p className="text-sm font-semibold text-gray-800">
                              {
                                addresses.find(
                                  (address) => address.id === selectedAddressId,
                                )?.fullName
                              }
                            </p>

                            <p className="text-xs text-gray-500 mt-1">
                              {
                                addresses.find(
                                  (address) => address.id === selectedAddressId,
                                )?.city
                              }
                              ,{" "}
                              {
                                addresses.find(
                                  (address) => address.id === selectedAddressId,
                                )?.state
                              }{" "}
                              -{" "}
                              {
                                addresses.find(
                                  (address) => address.id === selectedAddressId,
                                )?.pincode
                              }
                            </p>
                          </div>
                        )}

                      {paymentError && (
                        <div className="mt-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                          <p className="text-sm font-semibold text-red-800">
                            {paymentVerificationFailed
                              ? "Payment verification failed"
                              : "Payment failed"}
                          </p>

                          <p className="text-xs text-red-700 mt-1">
                            {paymentError}
                          </p>

                          {paymentVerificationFailed && (
                            <button
                              type="button"
                              onClick={handleRecoverPayment}
                              className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-red-700"
                            >
                              Check Payment Status
                            </button>
                          )}
                        </div>
                      )}

                      {/* Continue button */}

                      <button
                        onClick={handleContinueToPayment}
                        disabled={!canContinue}
                        className={`w-full mt-6 py-3.5 rounded-xl text-base font-bold flex items-center justify-center gap-2 transition-all
                          ${
                            canContinue
                              ? "bg-pink-600 text-white hover:bg-pink-700 hover:shadow-lg cursor-pointer"
                              : "bg-gray-200 text-gray-400 cursor-not-allowed"
                          }`}
                      >
                        {isValidating ? (
                          "Validating..."
                        ) : unavailableItems.length > 0 ? (
                          "Address Cannot Deliver All Items"
                        ) : !selectedAddressId ? (
                          "Select an Address"
                        ) : !validated ? (
                          "Validating Address..."
                        ) : (
                          <>
                            Continue to Payment
                            <FaArrowRight size={13} />
                          </>
                        )}
                      </button>

                      <p className="text-[11px] text-gray-400 text-center mt-3 leading-relaxed">
                        Delivery charges and taxes are calculated according to
                        your selected delivery address.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </Container>

      {/* =========================================
          ADDRESS MODAL
      ========================================= */}

      <AddressFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSubmitAddress}
        address={null}
        loading={addressStatus === "loading"}
      />
    </Layout>
  );
};

export default Checkout;
