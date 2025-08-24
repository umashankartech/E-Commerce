const { Op } = require("sequelize");
const { Product, ProductCost, Pincode } = require("../models");



const getProducts = async (req, res) => {
  try {
    const { category, page = 0, search = "" } = req.query;
    const { pincode } = req.headers;
    const pageSize = 6;
    const offset = parseInt(page) * pageSize;

    if (!pincode) {
      return res.status(400).json({ message: "Pincode is required in headers" });
    }

    const pincodeData = await Pincode.findOne({ where: { code: pincode } });
    if (!pincodeData) {
      return res.status(404).json({ message: "Invalid pincode" });
    }

    let whereClause = {
      isActive: true,
      ...(category && category !== "All" && { category }),
      ...(search && {
        [Op.or]: [
          { name: { [Op.iLike]: `%${search}%` } },
          { category: { [Op.iLike]: `%${search}%` } }, // ✅ Add category search
          { description: { [Op.iLike]: `%${search}%` } },
        ],
      }),
    };

    const totalProducts = await Product.count({ where: whereClause });

    // If no products found based on search
    if (totalProducts === 0) {
      return res.status(200).json({
        message: "No products available",
        currentPage: parseInt(page),
        totalPages: 0,
        totalProducts: 0,
        products: [],
      });
    }

    const products = await Product.findAll({
      where: whereClause,
      include: [{ model: ProductCost, as: "costs" }],
      limit: pageSize,
      offset,
      order: [["createdAt", "DESC"]],
    });

    const updatedProducts = products.map((product) => ({
      ...product.dataValues,
      available: product.shelfLife >= pincodeData.shelfLife,
    }));

    return res.status(200).json({
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalProducts / pageSize),
      totalProducts,
      products: updatedProducts,
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    return res.status(500).json({ message: "An error occurred while fetching products." });
  }
};

const addProduct = async (req, res) => {
  try {
    const { name, description, category, slug, shelfLife, isActive, costs } = req.body;

    if (!name || !category || !shelfLife || !costs) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    // ✅ Handle image upload
    const imageUrl = req.file ? req.file.path : "imageNotProvided";

    // ✅ Create the product
    const newProduct = await Product.create({
      name,
      slug,
      description,
      category,
      shelfLife: parseInt(shelfLife),
      isActive: isActive === "true",
      image: imageUrl,
    });

    // ✅ Parse and add cost details (handling float values)
    const costData = Array.isArray(costs) ? costs : JSON.parse(costs || "[]");
    const costEntries = costData.map((cost) => ({
      productId: newProduct.id,
      weight: parseFloat(cost.weight),
      cost: parseFloat(cost.cost), // Ensuring float values
    }));

    if (costEntries.length > 0) {
      await ProductCost.bulkCreate(costEntries);
    }

    return res.status(201).json({ message: "Product added successfully", product: newProduct });
  } catch (error) {
    console.error("Error adding product:", error);
    return res.status(500).json({ message: "An error occurred while adding the product." });
  }
};

const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    console.log("Product ID received:", productId);
    const { name, description, slug, category, shelfLife, isActive, costs } = req.body;

    const product = await Product.findByPk(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    await product.update({
      name,
      slug,
      description,
      category,
      shelfLife: parseInt(shelfLife),
      isActive: isActive === "true",
    });

    // ✅ Ensure costs is an array and handle float conversion
    const parsedCosts = Array.isArray(costs) ? costs : JSON.parse(costs || "[]");

    if (parsedCosts.length > 0) {
      await ProductCost.destroy({ where: { productId: productId } });

      const costEntries = parsedCosts.map(cost => ({
        productId: productId,
        weight: parseFloat(cost.weight),
        cost: parseFloat(cost.cost), // Ensuring float values
      }));

      await ProductCost.bulkCreate(costEntries);
    }

    // ✅ Fetch the updated product with costs after the update
    const updatedProduct = await Product.findByPk(productId, {
      include: [{ model: ProductCost, as: "costs" }],
    });

    return res.status(200).json(updatedProduct); //  Return the updated product
  } catch (error) {
    console.error("Error updating product:", error);
    return res.status(500).json({ message: "An error occurred while updating product." });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await Product.findByPk(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    await product.update({ isActive: false });
    // return res.status(200).json({ message: "Product deleted successfully" });
    return res.status(200).json({ id: productId, message: "Product deleted successfully" });
  } catch (error) {
    console.error("Error deleting product:", error);
    return res.status(500).json({ message: "An error occurred while deleting product." });
  }
};


module.exports = {getProducts,addProduct,updateProduct,deleteProduct}

























