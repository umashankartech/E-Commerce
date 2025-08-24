const express = require('express');
const { validateUser } = require('./validateUser.js');
const router = express.Router();
const { registerUser, loginUser, refreshToken, logoutUser, updateUser, getUser } = require('../controllers/userController.js');

router.post('/register',registerUser);
router.post('/login',loginUser);
router.get('/profile',validateUser,getUser);
router.post('/refreshToken',refreshToken);
router.get('/logout',validateUser,logoutUser);
router.put('/update',validateUser,updateUser);

module.exports = router;