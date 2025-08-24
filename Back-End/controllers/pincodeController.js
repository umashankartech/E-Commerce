const { Pincode } = require("../models");

const checkPincode = async (req, res) => {
  try {
    const { pincode } = req.headers;

    // Check if the pincode exists in the database
    const pincodeData = await Pincode.findOne({ where: { code: pincode } });

    if (!pincodeData) {
      return res.status(400).json({ message: "Invalid Pincode" });
    }
    
    return res.status(200).json({
      estimatedDays: pincodeData.estimatedDays,
      message: "Valid Pincode",
    });
    
  } catch (error) {
    console.error("Error checking pincode:", error);
    return res.status(500).json({ estimatedDays: null, message: "Something went wrong" });
  }
};

module.exports = { checkPincode };
