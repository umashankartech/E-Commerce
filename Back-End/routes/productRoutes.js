const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const {validateUser} = require("./validateUser.js");
const { getProducts, addProduct, updateProduct, deleteProduct } = require("../controllers/productController.js");


const storage = multer.diskStorage({
    destination: "./uploads/",
    filename: (req, file, cb) => {
      cb(null, Date.now() + path.extname(file.originalname));
    },
  });
const upload = multer({ storage });


router.get("/", getProducts);
router.post("/addProduct", upload.single("image"), addProduct);
router.put("/updateProduct/:productId", upload.single("image"), updateProduct);
router.put("/deleteProduct/:productId", deleteProduct);

module.exports = router;