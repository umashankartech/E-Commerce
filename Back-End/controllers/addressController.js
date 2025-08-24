const { Address } = require("../models");


// ✅ Add Address
const addAddress = async (req, res) => {
  try {
    const { addressLine1, addressLine2, landmark, city, state, pincode } = req.body;
    const userId = req.userId; // Assuming userId is extracted from auth middleware

    if (!userId) {
      return res.status(400).json({ message: "User ID is required." });
    }

    const newAddress = await Address.create({
      addressLine1,
      addressLine2,
      landmark,
      city,
      state,
      pincode,
      userId,
    });

    return res.status(201).json({ message: "Address added successfully", address: newAddress });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ✅ Update Address
const updateAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const userId = req.userId; // Extract user ID from authentication middleware
    const updateFields = req.body; // Fields to update

    // Find address belonging to the user
    const address = await Address.findOne({ where: { id: addressId, userId } });

    if (!address) {
      return res.status(404).json({ message: "Address not found" });
    }

    // Update only the provided fields
    await address.update(updateFields);

    return res.status(200).json({ message: "Address updated successfully", address });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ✅ Delete Address
const deleteAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const userId = req.userId; // Extract user ID

    // Find and delete the address belonging to the user
    const deleted = await Address.destroy({ where: { id: addressId, userId } });

    if (!deleted) {
      return res.status(404).json({ message: "Address not found" });
    }

    return res.status(200).json({ message: "Address deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ✅ Get Addresses (Returns empty array if none found)
const getAddresses = async (req, res) => {
  try {
    const userId = req.userId; // Extract user ID

    const addresses = await Address.findAll({ where: { userId } });

    return res.status(200).json({ addresses });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

module.exports = {
  addAddress,
  updateAddress,
  deleteAddress,
  getAddresses,
};
