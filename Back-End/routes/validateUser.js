const { User } = require("../models");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const validateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const sessionId = req.headers["session-id"];
    let userId = null;
    let isAdmin = false;
    let isAuth = false;
    if (!sessionId) {
      return res.status(400).json({ message: "SessionId is required" });
    }

    //  Check if user is authenticated (has access token)
    if (authHeader) {  
      const token = authHeader.split(" ")[1];

      try {
        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        userId = decoded.id;

        // Fetch user from the database
        const user = await User.findByPk(userId);
        if (!user) {
          return res.status(401).json({ message: "User not found" });
        }
        isAuth = true;
        isAdmin = user.isAdmin;
      } catch (error) {
        return res.status(401).json({ message: "Invalid or expired token" });
      }
    }

    //  Check if session user exists using findOrCreate
    const [sessionUser, created] = await User.findOrCreate({
      where: { sessionId },
      defaults: {} // No need to provide extra fields
    });

    if (!userId) {
      userId = sessionUser.id;
    } else if (sessionUser.id !== userId) {
      return res.status(202).json({ message: "Session ID already in use by another user" });
    }

    req.userId = userId;
    req.isAdmin = isAdmin;
    req.isAuth = isAuth;

    next();
  } catch (error) {
    return res.status(500).json({ error: "Server error", details: error.message });
  }
};

module.exports = { validateUser };
