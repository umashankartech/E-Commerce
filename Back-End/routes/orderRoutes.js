const express = require("express");
const router = express.Router();
const { validateUser } = require("./validateUser.js");
const {
  checkout,
  getOrders,
  getOrderById,
  createPaymentOrder,
  verifyPayment,
  recoverPayment,
} = require("../controllers/orderController.js");

router.post("/checkout", validateUser, checkout);
router.get("/", validateUser, getOrders);
router.post("/create-payment-order", validateUser, createPaymentOrder);
router.post("/verify-payment", validateUser, verifyPayment);
router.post("/recover-payment", validateUser, recoverPayment);
router.get("/:orderId", validateUser, getOrderById);
module.exports = router;
