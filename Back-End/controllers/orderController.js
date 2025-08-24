const { Cart, CartItems, Order, OrderedItem } = require("../models");


const checkout = async (req, res) => {
    try {
        const userId = req.userId; // Comes from middleware
        
        // Get user's cart and active cart items
        const cart = await Cart.findOne({ where: { userId } });
        if (!cart) return res.status(400).json({ message: "Cart not found" });

        const cartItems = await CartItems.findAll({ where: { cartId: cart.id, isActive: true } });
        if (cartItems.length === 0) return res.status(400).json({ message: "Cart is empty" });

        // Check for existing active order
        let order = await Order.findOne({ where: { userId, status: "onProgress" } });
        
        if (!order) {
            // Create new order if no active order exists
            order = await Order.create({
                userId,
                shippingCost: cart.shippingCharge,
                tax: cart.tax,
                price: cart.totalCost,
                grandTotal: cart.finalTotal,
                status: "onProgress",
            });
        } else {
            // Update existing order
            order.shippingCost = cart.shippingCharge;
            order.tax = cart.tax;
            order.price = cart.totalCost;
            order.grandTotal = cart.finalTotal;
            await order.save();

            // Remove existing ordered items
            await OrderedItem.destroy({ where: { orderId: order.id } });
        }

        // Move cart items to ordered items
        const orderedItems = cartItems.map(item => ({
            orderId: order.id,
            productId: item.productId,
            name: item.name,
            image: item.image,
            slug: item.slug,
            description: item.description,
            category: item.category,
            shelfLife: item.shelfLife,
            quantity: item.quantity,
            weight: item.weight,
            cost: item.cost,
            totalCost: item.totalCost,
        }));

        await OrderedItem.bulkCreate(orderedItems);

        return res.status(200).json({
            message: "Checkout successful. Order placed.",
            order,
            orderedItems,
        });
    } catch (error) {
        console.error("Error during checkout:", error);
        return res.status(500).json({ message: "Server error", details: error.message });
    }
};






module.exports = { checkout };
