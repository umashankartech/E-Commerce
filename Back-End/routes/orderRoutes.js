const express = require('express');
const router = express.Router();
const { validateUser } = require('./validateUser.js');
const { checkout } = require('../controllers/orderController.js');

router.post('/checkout', validateUser, checkout);
module.exports = router;