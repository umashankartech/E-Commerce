const express = require('express');
const { validateUser } = require('./validateUser.js');
const { getAddresses, addAddress, updateAddress, deleteAddress } = require('../controllers/addressController.js');
const router = express.Router();



router.get('/',validateUser,getAddresses);
router.post('/addAddress',validateUser,addAddress);
router.put('/updateAddress/:addressId',validateUser,updateAddress);
router.delete('/deleteAddress/:addressId',validateUser, deleteAddress);

module.exports = router;