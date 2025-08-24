const express = require("express");
const cors = require("cors");
const { configDotenv } = require("dotenv");
const cookieParser = require("cookie-parser");
const productRoutes = require("./routes/productRoutes.js");
const cartRoutes = require("./routes/cartRoutes.js");
const userRoutes = require("./routes/userRoutes.js");
const addressRoutes = require("./routes/addressRoutes.js");
const orderRoutes = require("./routes/orderRoutes.js");
const pincodeRoutes = require("./routes/pincodeRoutes.js");
configDotenv();
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: "http://localhost:5173", 
    credentials: true, 
  })
);
app.use(express.json());  
app.use("/uploads", express.static("uploads"));
app.get("/", (req, res) => {
  res.send("hello im here");
});

app.use("/products",productRoutes);
app.use("/cart",cartRoutes);
app.use("/user",userRoutes);
app.use("/address",addressRoutes);
app.use("/orders",orderRoutes);
app.use("/pincode",pincodeRoutes);


const Port = process.env.PORT || 8000;
app.listen(Port, () => {
  console.log(`app is listening at port ${Port}`);
});