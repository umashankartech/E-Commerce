const express = require("express");
const router = express.Router();
const { validateUser } = require("./validateUser.js");
const {
  getCartItems,
  addToCart,
  updateCartItem,
  removeCartItem,
  getCartSummary,
  validateCheckout,
} = require("../controllers/cartController.js");

router.get("/", validateUser, getCartItems);
router.post("/add", validateUser, addToCart);
router.put("/update/:productId", validateUser, updateCartItem);
router.put("/remove/:productId", validateUser, removeCartItem);
router.get("/summary", validateUser, getCartSummary);
router.post("/validate-checkout", validateUser, validateCheckout);
module.exports = router;
