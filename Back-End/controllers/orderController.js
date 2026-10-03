const {
  Order,
  OrderedItem,
  OrderedAddress,
  Cart,
  CartItem,
  sequelize,
} = require("../models");
const { getCheckoutDetails } = require("../utils/checkouthelper");
const razorpay = require("../utils/razorpay");
const crypto = require("crypto");

const checkout = async (req, res) => {
  let transaction;
  try {
    transaction = await sequelize.transaction();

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

    const { address, cartItems, summary } = result;

    let order = await Order.findOne({
      where: {
        userId,
        status: "onProgress",
      },
      transaction,
    });

    if (!order) {
      order = await Order.create(
        {
          userId,
          shippingCost: summary.shippingCharge,
          tax: summary.tax,
          price: summary.total,
          status: "onProgress",
        },
        { transaction },
      );
    } else {
      order.shippingCost = summary.shippingCharge;
      order.tax = summary.tax;
      order.price = summary.total;

      await order.save({ transaction });

      await OrderedItem.destroy({
        where: {
          orderId: order.id,
        },
        transaction,
      });

      await OrderedAddress.destroy({
        where: {
          orderId: order.id,
        },
        transaction,
      });
    }

    const orderedAddress = await OrderedAddress.create(
      {
        orderId: order.id,
        fullName: address.fullName,
        phoneNumber: address.phoneNumber,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
      },
      { transaction },
    );

    const orderedItems = cartItems.map((item) => ({
      orderId: order.id,
      productId: item.productId,
      name: item.name,
      image: item.image,
      slug: item.slug,
      description: item.description,
      category: item.category,
      shelfLife: item.shelfLife,
      quantity: item.quantity,
      weight: item.weight,
      cost: item.cost,
      totalCost: item.totalCost,
    }));

    await OrderedItem.bulkCreate(orderedItems, { transaction });
    await transaction.commit();

    return res.status(200).json({
      message: "Checkout successful. Order created.",
      order,
      orderedAddress,
      orderedItems,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Error during checkout:", error);

    return res.status(500).json({
      message: "Server error",
      details: error.message,
    });
  }
};

const getOrders = async (req, res) => {
  try {
    const userId = req.userId;

    const orders = await Order.findAll({
      where: {
        userId,
        isActive: true,
      },
      include: [
        {
          model: OrderedAddress,
          as: "orderedAddress",
        },
        {
          model: OrderedItem,
          as: "orderedItems",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Orders fetched successfully.",
      orders,
    });
  } catch (error) {
    console.error("Error fetching orders:", error);

    return res.status(500).json({
      message: "Server error",
      details: error.message,
    });
  }
};

const createPaymentOrder = async (req, res) => {
  try {
    const userId = req.userId;
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        message: "Order ID is required.",
      });
    }

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId,
        isActive: true,
      },
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        message: "This order has already been paid.",
      });
    }

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(order.grandTotal * 100),
      currency: "INR",
      receipt: `order_${order.id}`,
    });

    order.razorpayOrderId = razorpayOrder.id;

    await order.save();

    return res.status(200).json({
      message: "Razorpay order created successfully.",
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error);

    return res.status(500).json({
      message: "Failed to create payment order.",
      details: error.message,
    });
  }
};

const verifyPayment = async (req, res) => {
  let transaction;

  try {
    const userId = req.userId;

    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (
      !orderId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Payment verification details are required.",
      });
    }

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId,
        isActive: true,
      },
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    if (order.paymentStatus === "paid") {
      if (
        order.razorpayOrderId === razorpay_order_id &&
        order.razorpayPaymentId === razorpay_payment_id
      ) {
        return res.status(200).json({
          message: "Payment was already verified.",
          order,
        });
      }

      return res.status(400).json({
        message: "This order has already been paid.",
      });
    }

    if (order.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        message: "Invalid Razorpay order.",
      });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({
        message: "Payment verification failed.",
      });
    }
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    if (payment.order_id !== razorpay_order_id) {
      return res.status(400).json({
        message: "Payment does not belong to this Razorpay order.",
      });
    }

    if (payment.amount !== Math.round(order.grandTotal * 100)) {
      return res.status(400).json({
        message: "Payment amount does not match the order amount.",
      });
    }

    if (payment.currency !== "INR") {
      return res.status(400).json({
        message: "Invalid payment currency.",
      });
    }

    if (payment.status !== "captured") {
      return res.status(400).json({
        message: "Payment has not been captured.",
      });
    }

    // Start transaction only after payment verification succeeds
    transaction = await sequelize.transaction();

    // Mark order as paid
    order.paymentStatus = "paid";
    order.razorpayPaymentId = razorpay_payment_id;
    order.status = "confirmed";

    await order.save({ transaction });

    // Clear current cart items
    const cart = await Cart.findOne({
      where: { userId },
      transaction,
    });

    if (cart) {
      await CartItem.destroy({
        where: {
          cartId: cart.id,
        },
        transaction,
      });

      cart.total = 0;
      cart.tax = 0;
      cart.shippingCharge = 0;
      cart.grandTotal = 0;

      await cart.save({ transaction });
    }

    await transaction.commit();

    return res.status(200).json({
      message: "Payment verified successfully.",
      order,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Error verifying payment:", error);

    return res.status(500).json({
      message: "Failed to verify payment.",
      details: error.message,
    });
  }
};

const getOrderById = async (req, res) => {
  try {
    const userId = req.userId;
    const { orderId } = req.params;

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId,
        isActive: true,
      },
      include: [
        {
          model: OrderedAddress,
          as: "orderedAddress",
        },
        {
          model: OrderedItem,
          as: "orderedItems",
        },
      ],
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      message: "Order fetched successfully.",
      order,
    });
  } catch (error) {
    console.error("Error fetching order:", error);

    return res.status(500).json({
      message: "Server error",
      details: error.message,
    });
  }
};

const recoverPayment = async (req, res) => {
  let transaction;

  try {
    const userId = req.userId;
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        message: "Order ID is required.",
      });
    }

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId,
        isActive: true,
      },
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    // Payment is already recorded in our database
    if (order.paymentStatus === "paid") {
      return res.status(200).json({
        message: "Payment was already verified.",
        order,
      });
    }

    if (!order.razorpayOrderId) {
      return res.status(400).json({
        message: "No Razorpay order is associated with this order.",
      });
    }

    // Fetch the Razorpay order
    const razorpayOrder = await razorpay.orders.fetch(order.razorpayOrderId);

    if (!razorpayOrder) {
      return res.status(404).json({
        message: "Razorpay order not found.",
      });
    }

    // Fetch payments made against this Razorpay order
    const payments = await razorpay.orders.fetchPayments(order.razorpayOrderId);

    const capturedPayment = payments.items?.find(
      (payment) =>
        payment.status === "captured" &&
        payment.order_id === order.razorpayOrderId &&
        payment.amount === Math.round(order.grandTotal * 100) &&
        payment.currency === "INR",
    );

    if (!capturedPayment) {
      return res.status(400).json({
        message: "No captured payment was found for this order.",
      });
    }

    // Start transaction only after payment is confirmed
    transaction = await sequelize.transaction();

    order.paymentStatus = "paid";
    order.razorpayPaymentId = capturedPayment.id;
    order.status = "confirmed";

    await order.save({ transaction });

    // Clear current cart items
    const cart = await Cart.findOne({
      where: { userId },
      transaction,
    });

    if (cart) {
      await CartItem.destroy({
        where: {
          cartId: cart.id,
        },
        transaction,
      });

      cart.total = 0;
      cart.tax = 0;
      cart.shippingCharge = 0;
      cart.grandTotal = 0;

      await cart.save({ transaction });
    }

    await transaction.commit();

    return res.status(200).json({
      message: "Payment recovered and verified successfully.",
      order,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Error recovering payment:", error);

    return res.status(500).json({
      message: "Failed to recover payment.",
      details: error.message,
    });
  }
};

module.exports = {
  checkout,
  getOrders,
  createPaymentOrder,
  recoverPayment,
  verifyPayment,
  getOrderById,
};
