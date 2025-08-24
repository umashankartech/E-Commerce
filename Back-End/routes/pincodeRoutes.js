const express = require('express');
const router = express.Router();
const { validateUser } = require('./validateUser.js');
const { checkPincode } = require('../controllers/pincodeController.js');

router.get('/',validateUser,checkPincode);

module.exports = router;