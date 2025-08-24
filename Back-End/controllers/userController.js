const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
require("dotenv").config();
const { User, Cart, CartItem, Pincode } = require("../models");
const {
  generateAccessToken,
  generateRefreshToken,
} = require("../utils/generateToken");

const registerUser = async (req, res) => {
  try {
    const { name, email, password, phoneNumber } = req.body;
    const sessionId = req.headers["session-id"];

    if (!sessionId) {
      return res
        .status(400)
        .json({ message: "Session ID is required for registration" });
    }

    if (!name || !email || !password || !phoneNumber) {
      return res.status(400).json({
        message: "Name, email, password, and phone number are required.",
      });
    }

    let user = await User.findOne({ where: { sessionId } });

    if (!user) {
      return res
        .status(400)
        .json({ message: "No session user found. Please refresh the page." });
    }

    // Check if email is already taken by another user
    const emailExists = await User.findOne({ where: { email } });
    if (emailExists) {
      return res.status(400).json({ message: "Email is already in use" });
    }

    // Upgrade the silent user with email & password
    user.name = name;
    user.email = email;
    user.phoneNumber = phoneNumber;
    user.password = await bcrypt.hash(password, 10);
    await user.save();

    return res
      .status(201)
      .json({ message: "User registered successfully. Please log in." });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const sessionId = req.headers["session-id"]; // Get session ID from headers
    const { pincode } = req.headers;


    if (!sessionId) {
      return res
        .status(400)
        .json({ message: "Session ID is required for login" });
    }

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ where: { email } });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    user.refreshToken = refreshToken;
    await user.save();

    // Case 1: If sessionId == user.sessionId (for new users)
    if (sessionId === user.sessionId) {
      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "Strict",
      });

      return res.json({
        accessToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          sessionId: user.sessionId,
          isAdmin: user.isAdmin,
        },
      });
          }
    // Case 2: If sessionId !== user.sessionId and no cart is found
    const sessionUser = await User.findOne({ where: { sessionId } });

    if (!sessionUser) {
      return res
        .status(400)
        .json({ message: "Session user not found, please refresh the page." });
    }
    // Check if session user has cart
    const sessionCart = await Cart.findOne({
      where: { userId: sessionUser.id, isActive: true },
    });
    // No cart, so just update sessionId in the user
    if (!sessionCart) {
      user.sessionId = sessionId;
      sessionUser.sessionId = `session-${Date.now()}`; // Update sessionId to ensure it's unique
      await sessionUser.save();
      await user.save();

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "Strict",
      });

      return res.json({
        accessToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          sessionId: user.sessionId,
          isAdmin: user.isAdmin,
        },
      });
          }

    // Case 3: If session has cart, but logged-in user has no cart
    const userCart = await Cart.findOne({
      where: { userId: user.id, isActive: true },
    });

    if (!userCart) {
      sessionCart.userId = user.id; // Assign the session cart to the logged-in user
      user.sessionId = sessionId; // Set session ID in the logged-in user record
      sessionUser.sessionId = `session-${Date.now()}`; // Update session ID of silent user to maintain uniqueness

      await sessionCart.save();
      await sessionUser.save();
      await user.save();

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "Strict",
      });

      return res.json({
        accessToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          sessionId: user.sessionId,
          isAdmin: user.isAdmin,
        },
      });
          }

    // Case 4: If both session cart and user cart exist, merge cart items
    const sessionCartItems = await CartItem.findAll({
      where: { cartId: sessionCart.id, isActive: true },
    });
    let totalMergedCost = userCart.totalCost || 0;
    let totalMergedWeight = userCart.totalWeight || 0;

    for (const item of sessionCartItems) {
      const existingItem = await CartItem.findOne({
        where: { cartId: userCart.id, name: item.name, weight: item.weight,  isActive: true },
      });
      if (existingItem) {
        existingItem.quantity += item.quantity;
        await existingItem.save();
      } else {
        await CartItem.create({
          cartId: userCart.id,
          productId: item.productId, 
          name: item.name,
          image: item.image,
          slug: item.slug,
          description: item.description,
          category: item.category,
          shelfLife: item.shelfLife,
          quantity: item.quantity,
          cost: item.cost,
          weight: item.weight,
          isActive: true,
        });
      }
      totalMergedCost += item.totalCost;
      totalMergedWeight += item.quantity * (item.weight || 0);
    }

    const pincodeData = await Pincode.findOne({ where: { code: pincode } });
    if (!pincodeData) {
      return res.status(404).json({ message: "Invalid pincode" });
    }

    const extraWeightCharge = pincodeData.extraCostPerKg * totalMergedWeight;
    const shippingCharge = pincodeData.shippingCharge + extraWeightCharge;
    const taxAmount = (totalMergedCost * pincodeData.tax) / 100;
    const finalTotal = totalMergedCost + taxAmount + shippingCharge;

    userCart.totalCost = totalMergedCost;
    userCart.totalWeight = totalMergedWeight;
    userCart.costForWeight = extraWeightCharge;
    userCart.shippingCharge = shippingCharge;
    userCart.tax = taxAmount;
    userCart.finalTotal = finalTotal;
    await userCart.save();

    sessionCart.isActive = false;
    await sessionCart.save();

    user.sessionId = sessionId;
    sessionUser.sessionId = `session-${Date.now()}`;
    await sessionUser.save();
    await user.save();

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    });

    return res.json({
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        sessionId: user.sessionId,
        isAdmin: user.isAdmin,
      },
    });
      } catch (error) {
    console.error("Error logging in user:", error);
    return res
      .status(500)
      .json({ message: "Server error", details: error.message });
  }
};

const refreshToken = async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken)
    return res.status(401).json({ message: "Refresh token required" });

  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    const user = await User.findByPk(decoded.id);

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(403).json({ message: "Invalid refresh token" });
    }

    const newAccessToken = generateAccessToken(user.id);
    return res.json({ accessToken: newAccessToken });
  } catch (error) {
    return res.status(403).json({ message: "Invalid refresh token" });
  }
};

const logoutUser = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const user = await User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.refreshToken = null;
    user.sessionId = `session-${Date.now()}`; // Reset session ID
    await user.save();

    res.clearCookie("refreshToken");

    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { name, email, phoneNumber, password } = req.body;
    const userId = req.userId; // Assuming userId is extracted from auth middleware

    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if the new email is already in use (excluding current user's email)
    if (email && email !== user.email) {
      const emailExists = await User.findOne({ where: { email } });
      if (emailExists) {
        return res.status(400).json({ message: "Email is already in use" });
      }
    }

    // Update fields only if provided
    if (name) user.name = name;
    if (email) user.email = email;
    if (phoneNumber) user.phoneNumber = phoneNumber;
    if (password) user.password = await bcrypt.hash(password, 10);

    await user.save();

    return res.status(200).json({ message: "User updated successfully", user });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

const getUser = async (req, res) => {
  try {
    const userId = req.userId; // Assuming userId is extracted from auth middleware
    
    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const user = await User.findByPk(userId, {
      attributes: { exclude: ["password"] }, // Exclude password from response
    });

    // Instead of sending an error, return an empty object if user not found
    return res.status(200).json({ user: user || {} });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  refreshToken,
  logoutUser,
  updateUser,
  getUser,
};