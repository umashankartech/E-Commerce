const { Address } = require("../models");

// Fields that are allowed to be created/updated
const ADDRESS_FIELDS = [
  "fullName",
  "phoneNumber",
  "addressLine1",
  "addressLine2",
  "landmark",
  "city",
  "state",
  "pincode",
  "addressType",
  "isDefault",
];

// Allowed address types
const VALID_ADDRESS_TYPES = ["HOME", "WORK", "OTHER"];

// --------------------------------------------------
// Add Address
// --------------------------------------------------
const addAddress = async (req, res) => {
  try {
    const {
      fullName,
      phoneNumber,
      addressLine1,
      addressLine2,
      landmark,
      city,
      state,
      pincode,
      addressType = "HOME",
      isDefault = false,
    } = req.body;

    const userId = req.userId;

    // Authentication check
    if (!userId) {
      return res.status(401).json({
        message: "User authentication required.",
      });
    }

    // Required fields
    if (
      !fullName ||
      !phoneNumber ||
      !addressLine1 ||
      !city ||
      !state ||
      !pincode
    ) {
      return res.status(400).json({
        message:
          "Full name, phone number, address, city, state and pincode are required.",
      });
    }

    // Phone validation
    if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
      return res.status(400).json({
        message: "Please enter a valid 10-digit Indian phone number.",
      });
    }

    // Pincode validation
    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({
        message: "Please enter a valid 6-digit pincode.",
      });
    }

    // Address type validation
    if (!VALID_ADDRESS_TYPES.includes(addressType)) {
      return res.status(400).json({
        message: "Invalid address type.",
      });
    }

    // --------------------------------------------------
    // If this address is default,
    // remove default status from existing addresses
    // --------------------------------------------------
    if (isDefault) {
      await Address.update(
        { isDefault: false },
        {
          where: {
            userId,
            isDefault: true,
          },
        }
      );
    }

    const newAddress = await Address.create({
      fullName,
      phoneNumber,
      addressLine1,
      addressLine2,
      landmark,
      city,
      state,
      pincode,
      addressType,
      isDefault,
      userId,
    });

    return res.status(201).json({
      message: "Address added successfully.",
      address: newAddress,
    });
  } catch (error) {
    console.error("Add Address Error:", error);

    return res.status(500).json({
      message: "Server error while adding address.",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// Update Address
// --------------------------------------------------
const updateAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required.",
      });
    }

    if (!addressId) {
      return res.status(400).json({
        message: "Address ID is required.",
      });
    }

    // Make sure address belongs to logged-in user
    const address = await Address.findOne({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      return res.status(404).json({
        message: "Address not found.",
      });
    }

    // Only allow known fields
    const updateFields = {};

    ADDRESS_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateFields[field] = req.body[field];
      }
    });

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        message: "No valid fields provided for update.",
      });
    }

    // --------------------------------------------------
    // Validate phone number
    // --------------------------------------------------
    if (
      updateFields.phoneNumber !== undefined &&
      !/^[6-9]\d{9}$/.test(updateFields.phoneNumber)
    ) {
      return res.status(400).json({
        message: "Please enter a valid 10-digit Indian phone number.",
      });
    }

    // --------------------------------------------------
    // Validate pincode
    // --------------------------------------------------
    if (
      updateFields.pincode !== undefined &&
      !/^\d{6}$/.test(updateFields.pincode)
    ) {
      return res.status(400).json({
        message: "Please enter a valid 6-digit pincode.",
      });
    }

    // --------------------------------------------------
    // Validate address type
    // --------------------------------------------------
    if (
      updateFields.addressType !== undefined &&
      !VALID_ADDRESS_TYPES.includes(updateFields.addressType)
    ) {
      return res.status(400).json({
        message: "Invalid address type.",
      });
    }

    // --------------------------------------------------
    // If this address is being made default,
    // remove default status from other addresses
    // --------------------------------------------------
    if (updateFields.isDefault === true) {
      await Address.update(
        { isDefault: false },
        {
          where: {
            userId,
            isDefault: true,
          },
        }
      );
    }

    await address.update(updateFields);

    return res.status(200).json({
      message: "Address updated successfully.",
      address,
    });
  } catch (error) {
    console.error("Update Address Error:", error);

    return res.status(500).json({
      message: "Server error while updating address.",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// Delete Address
// --------------------------------------------------
const deleteAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required.",
      });
    }

    if (!addressId) {
      return res.status(400).json({
        message: "Address ID is required.",
      });
    }

    // Find address first so we know whether it was default
    const address = await Address.findOne({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      return res.status(404).json({
        message: "Address not found.",
      });
    }

    const wasDefault = address.isDefault;

    await address.destroy();

    // --------------------------------------------------
    // If default address was deleted,
    // automatically make another address default
    // --------------------------------------------------
    if (wasDefault) {
      const nextAddress = await Address.findOne({
        where: {
          userId,
        },
        order: [["createdAt", "DESC"]],
      });

      if (nextAddress) {
        await nextAddress.update({
          isDefault: true,
        });
      }
    }

    return res.status(200).json({
      message: "Address deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Address Error:", error);

    return res.status(500).json({
      message: "Server error while deleting address.",
      error: error.message,
    });
  }
};

// --------------------------------------------------
// Get Addresses
// --------------------------------------------------
const getAddresses = async (req, res) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required.",
      });
    }

    const addresses = await Address.findAll({
      where: {
        userId,
      },
      order: [
        ["isDefault", "DESC"],
        ["createdAt", "DESC"],
      ],
    });

    return res.status(200).json({
      addresses,
    });
  } catch (error) {
    console.error("Get Addresses Error:", error);

    return res.status(500).json({
      message: "Server error while fetching addresses.",
      error: error.message,
    });
  }
};

module.exports = {
  addAddress,
  updateAddress,
  deleteAddress,
  getAddresses,
};