const {
  Product,
  ProductCost,
  Pincode,
  Cart,
  CartItem,
  Address,
} = require("../models");
const { getCheckoutDetails } = require("../utils/checkouthelper");

const addToCart = async (req, res) => {
  try {
    const userId = req.userId; // Comes from middleware
    const { productId, weight, quantity } = req.body;
    const { pincode } = req.headers;

    if (!productId || !weight || !quantity || !pincode) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const product = await Product.findByPk(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const productCost = await ProductCost.findOne({
      where: { productId, weight },
    });
    if (!productCost)
      return res.status(400).json({ message: "Invalid weight selection" });

    // 🔹 Get pincode details
    const pincodeData = await Pincode.findOne({ where: { code: pincode } });
    if (!pincodeData)
      return res.status(404).json({ message: "Invalid pincode" });

    // 🔹 Check if an active cart exists
    let cart = await Cart.findOne({ where: { userId } });
    if (!cart) {
      cart = await Cart.create({
        userId,
        totalCost: 0,
        totalWeight: 0,
        costForWeight: 0,
        shippingCharge: 0, // ✅ New Field
        tax: 0,
        finalTotal: 0,
      });
    }

    // Check if item already exists in cart
    let cartItem = await CartItem.findOne({
      where: { cartId: cart.id, productId, weight, isActive: true }, // ✅ Only fetch active items
    });

    if (cartItem) {
      // 🔹 Update quantity & total cost
      cartItem.quantity += quantity;
      cartItem.totalCost = cartItem.quantity * productCost.cost;
      await cartItem.save();
    } else {
      // 🔹 Add new active item to cart
      cartItem = await CartItem.create({
        cartId: cart.id,
        productId,
        name: product.name,
        image: product.image,
        slug: product.slug,
        description: product.description,
        category: product.category,
        isActive: true,
        shelfLife: product.shelfLife,
        quantity,
        weight,
        cost: productCost.cost,
        totalCost: productCost.cost * quantity,
      });
    }

    // 🔹 Fetch only active cart items
    const cartItems = await CartItem.findAll({
      where: { cartId: cart.id, isActive: true },
    });

    // 🔹 Calculate total weight
    const totalWeight = cartItems.reduce(
      (sum, item) => sum + item.quantity * parseFloat(item.weight),
      0,
    );

    // 🔹 Calculate extra weight charge if total weight > 5kg
    // const extraWeightCharge = totalWeight > 5 ? (totalWeight - 5) * pincodeData.extraCostPerKg : 0;
    const extraWeightCharge = pincodeData.extraCostPerKg * totalWeight;

    // 🔹 Calculate shipping charge (from pincode)
    const shippingCharge = pincodeData.shippingCharge + extraWeightCharge;

    // 🔹 Calculate total cost & tax
    const totalCost = cartItems.reduce((sum, item) => sum + item.totalCost, 0);
    const taxAmount = (totalCost * pincodeData.tax) / 100;

    // 🔹 Calculate final total (including shipping)
    const finalTotal = totalCost + taxAmount + shippingCharge;

    // 🔹 Update cart totals
    cart.totalCost = totalCost;
    cart.totalWeight = totalWeight;
    cart.costForWeight = extraWeightCharge;
    cart.shippingCharge = shippingCharge; // ✅ Added shipping cost
    cart.tax = taxAmount;
    cart.finalTotal = finalTotal;
    await cart.save();

    return res.status(200).json({
      message: "Item added to cart successfully.",
      cart,
      cartItem,
    });
  } catch (error) {
    console.error("Error adding item to cart:", error);
    return res
      .status(500)
      .json({ message: "Server error", details: error.message });
  }
};

const getCartItems = async (req, res) => {
  try {
    const userId = req.userId; // Comes from middleware

    // Find the cart for the user
    const cart = await Cart.findOne({ where: { userId } });

    // If no cart exists, return an empty array
    if (!cart) {
      return res.status(200).json({ cartItems: [] });
    }

    // Fetch active cart items
    const cartItems = await CartItem.findAll({
      where: { cartId: cart.id, isActive: true },
    });

    return res.status(200).json({ cartItems });
  } catch (error) {
    console.error("Error fetching cart items:", error);
    return res
      .status(500)
      .json({ message: "Server error", details: error.message });
  }
};

const updateCartItem = async (req, res) => {
  try {
    console.log("called me");
    const userId = req.userId; // From middleware
    const { productId } = req.params; // Get productId from URL
    const { quantity, weight } = req.body; // Get request data
    const { pincode } = req.headers;
    console.log(quantity);
    console.log(weight);
    if (!quantity || quantity < 1) {
      return res
        .status(400)
        .json({ message: "Quantity must be greater than 0." });
    }

    // Find the active cart for the user
    const cart = await Cart.findOne({ where: { userId } });
    if (!cart) {
      return res.status(404).json({ message: "No active cart found." });
    }

    // Find the cart item
    const cartItem = await CartItem.findOne({
      where: { cartId: cart.id, productId, weight, isActive: true },
    });
    if (!cartItem) {
      return res.status(404).json({ message: "Item not found in the cart." });
    }

    // 🔹 Get the product price for the given weight
    const productCost = await ProductCost.findOne({
      where: { productId, weight },
    });
    if (!productCost) {
      return res.status(400).json({ message: "Invalid product weight." });
    }

    // 🔹 Get pincode details
    const pincodeData = await Pincode.findOne({ where: { code: pincode } });
    if (!pincodeData) {
      return res.status(404).json({ message: "Invalid pincode" });
    }

    // 🔹 Update quantity and total cost
    cartItem.quantity = quantity;
    cartItem.totalCost = cartItem.quantity * productCost.cost;
    await cartItem.save();

    // 🔹 Fetch all active cart items
    const cartItems = await CartItem.findAll({
      where: { cartId: cart.id, isActive: true },
    });

    // ✅ **Fixed total weight calculation**
    const totalWeight = cartItems.reduce(
      (sum, item) => sum + item.quantity * parseFloat(item.weight),
      0,
    );

    // 🔹 Calculate extra weight charge if total weight > 5kg
    // const extraWeightCharge = totalWeight > 5 ? (totalWeight - 5) * pincodeData.extraCostPerKg : 0;
    const extraWeightCharge = pincodeData.extraCostPerKg * totalWeight;

    // 🔹 Calculate shipping charge from pincode table
    const shippingCharge = pincodeData.shippingCharge + extraWeightCharge;

    // 🔹 Calculate total cost & tax
    const totalCost = cartItems.reduce((sum, item) => sum + item.totalCost, 0);
    const taxAmount = (totalCost * pincodeData.tax) / 100;

    // 🔹 Calculate final total (including extra weight charge, tax, and shipping)
    const finalTotal = totalCost + taxAmount + shippingCharge;

    // 🔹 Update cart totals
    cart.totalCost = totalCost;
    cart.totalWeight = totalWeight;
    cart.costForWeight = extraWeightCharge;
    cart.shippingCharge = shippingCharge;
    cart.tax = taxAmount;
    cart.finalTotal = finalTotal;
    await cart.save();

    return res.status(200).json({
      message: "Cart item updated successfully.",
      cart,
      cartItem,
    });
  } catch (error) {
    console.error("Error updating cart item:", error);
    return res
      .status(500)
      .json({ message: "An error occurred while updating the cart item." });
  }
};

const removeCartItem = async (req, res) => {
  try {
    const userId = req.userId; // Comes from middleware
    const { productId } = req.params; // Get productId from URL
    const { weight } = req.body; // Get weight & pincode from request
    const { pincode } = req.headers;
    // Find the active cart for the user
    const cart = await Cart.findOne({ where: { userId } });
    if (!cart) {
      return res.status(404).json({ message: "No active cart found." });
    }

    // 🔹 Find the cart item to remove
    const cartItem = await CartItem.findOne({
      where: { cartId: cart.id, productId, weight, isActive: true },
    });
    if (!cartItem) {
      return res.status(404).json({ message: "Item not found in the cart." });
    }

    // 🔹 Soft delete: Mark cart item as inactive
    cartItem.isActive = false;
    await cartItem.save();

    // Fetch all remaining active cart items
    const cartItems = await CartItem.findAll({
      where: { cartId: cart.id, isActive: true },
    });

    let totalWeight = 0;
    let totalCost = 0;
    let extraWeightCharge = 0;
    let taxAmount = 0;
    let shippingCharge = 0;
    let finalTotal = 0;

    if (cartItems.length > 0) {
      // 🔹 Recalculate total weight and cost
      totalWeight = cartItems.reduce(
        (sum, item) => sum + item.quantity * parseFloat(item.weight),
        0,
      );
      totalCost = cartItems.reduce((sum, item) => sum + item.totalCost, 0);

      // 🔹 Get pincode details for cost calculations
      const pincodeData = await Pincode.findOne({ where: { code: pincode } });
      if (!pincodeData) {
        return res.status(404).json({ message: "Invalid pincode" });
      }

      // 🔹 Calculate extra weight charge if total weight > 5kg
      //   extraWeightCharge = totalWeight > 5 ? (totalWeight - 5) * pincodeData.extraCostPerKg : 0;
      extraWeightCharge = pincodeData.extraCostPerKg * totalWeight;

      // 🔹 Calculate shipping charge
      shippingCharge = pincodeData.shippingCharge + extraWeightCharge;

      // 🔹 Calculate tax
      taxAmount = (totalCost * pincodeData.tax) / 100;

      // 🔹 Calculate final total
      finalTotal = totalCost + taxAmount + shippingCharge;
    }

    // 🔹 Update cart totals (Reset to 0 if cart is empty)
    cart.totalCost = totalCost;
    cart.totalWeight = totalWeight;
    cart.costForWeight = extraWeightCharge;
    cart.shippingCharge = shippingCharge;
    cart.tax = taxAmount;
    cart.finalTotal = finalTotal;
    await cart.save();

    return res.status(200).json({
      message: "Item removed from cart successfully.",
      cart,
      cartItem,
    });
  } catch (error) {
    console.error("Error removing item from cart:", error);
    return res
      .status(500)
      .json({ message: "An error occurred while removing the cart item." });
  }
};

const getCartSummary = async (req, res) => {
  try {
    const userId = req.userId;
    const cart = await Cart.findOne({ where: { userId } });
    if (!cart) {
      return res.status(200).json({ message: "Cart is empty", cart: {} });
    }
    const cartItems = await CartItem.findAll({
      where: { cartId: cart.id, isActive: true },
    });
    if (cartItems.length === 0) {
      return res.status(200).json({ message: "Cart is empty", cart: {} });
    }
    return res.status(200).json({
      message: "Cart summary retrieved successfully.",
      cart, // ✅ Sending the cart as it is
      cartItems,
    });
  } catch (error) {
    console.error("Error fetching cart summary:", error);
    return res
      .status(500)
      .json({ message: "Server error", details: error.message });
  }
};

const validateCheckout = async (req, res) => {
  try {
    const userId = req.userId;
    const { addressId } = req.body;

    if (!addressId) {
      return res.status(400).json({
        message: "Address is required.",
      });
    }

    const result = await getCheckoutDetails(userId, addressId);

    if (result.error) {
      return res.status(result.error.status).json({
        message: result.error.message,
        ...(result.error.unavailableItems && {
          unavailableItems: result.error.unavailableItems,
        }),
      });
    }

    return res.status(200).json({
      message: "Checkout validated successfully.",
      address: result.address,
      summary: result.summary,
    });
  } catch (error) {
    console.error("Error validating checkout:", error);

    return res.status(500).json({
      message: "An error occurred while validating checkout.",
    });
  }
};

module.exports = {
  getCartItems,
  addToCart,
  updateCartItem,
  removeCartItem,
  getCartSummary,
  validateCheckout,
};
