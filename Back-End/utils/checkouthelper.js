const { Product, Pincode, Cart, CartItem, Address } = require("../models");

const getCheckoutDetails = async (userId, addressId) => {
  const address = await Address.findOne({
    where: {
      id: addressId,
      userId,
    },
  });

  if (!address) {
    return {
      error: {
        status: 404,
        message: "Address not found.",
      },
    };
  }

  const pincodeData = await Pincode.findOne({
    where: {
      code: address.pincode,
    },
  });

  if (!pincodeData) {
    return {
      error: {
        status: 404,
        message: "Delivery is not available for this pincode.",
      },
    };
  }

  const cart = await Cart.findOne({
    where: {
      userId,
    },
  });

  if (!cart) {
    return {
      error: {
        status: 400,
        message: "Your cart is empty.",
      },
    };
  }

  const cartItems = await CartItem.findAll({
    where: {
      cartId: cart.id,
      isActive: true,
    },
  });

  if (cartItems.length === 0) {
    return {
      error: {
        status: 400,
        message: "Your cart is empty.",
      },
    };
  }

  const unavailableItems = [];

  for (const item of cartItems) {
    const product = await Product.findByPk(item.productId);

    if (!product) {
      unavailableItems.push({
        productId: item.productId,
        name: item.name,
        reason: "Product is no longer available.",
      });

      continue;
    }

    if (product.shelfLife < pincodeData.shelfLife) {
      unavailableItems.push({
        productId: item.productId,
        name: item.name,
        reason: "This product cannot be delivered to the selected pincode.",
      });
    }
  }

  if (unavailableItems.length > 0) {
    return {
      error: {
        status: 409,
        message: "Some products cannot be delivered to this address.",
        unavailableItems,
      },
    };
  }

  const totalWeight = cartItems.reduce(
    (sum, item) => sum + item.quantity * parseFloat(item.weight),
    0,
  );

  const totalCost = cartItems.reduce(
    (sum, item) => sum + Number(item.totalCost),
    0,
  );

  const extraWeightCharge = pincodeData.extraCostPerKg * totalWeight;

  const shippingCharge = pincodeData.shippingCharge + extraWeightCharge;

  const taxAmount = (totalCost * pincodeData.tax) / 100;

  const finalTotal = totalCost + taxAmount + shippingCharge;

  return {
    address,
    cart,
    cartItems,
    summary: {
      total: totalCost,
      totalWeight,
      extraWeightCharge,
      shippingCharge,
      tax: taxAmount,
      grandTotal: finalTotal,
    },
  };
};

module.exports = {
  getCheckoutDetails,
};
