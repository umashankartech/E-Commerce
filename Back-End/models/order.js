"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Order extends Model {
    static associate(models) {
      Order.belongsTo(models.User, {
        foreignKey: "userId",
        as: "user",
      });

      Order.hasOne(models.OrderedAddress, {
        foreignKey: "orderId",
        as: "orderedAddress",
        onDelete: "CASCADE",
      });

      Order.hasMany(models.OrderedItem, {
        foreignKey: "orderId",
        as: "orderedItems",
        onDelete: "CASCADE",
      });
    }
  }

  Order.init(
    {
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "Users",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      shippingCost: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0,
      },
      tax: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0,
      },
      price: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      grandTotal: {
        type: DataTypes.FLOAT, // Auto-calculated before saving
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "onProgress",
      },
      paymentStatus: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "pending",
      },

      razorpayOrderId: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      razorpayPaymentId: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: "Order",
      hooks: {
        beforeSave: (order) => {
          order.grandTotal = order.price + order.tax + order.shippingCost;
        },
      },
    },
  );

  return Order;
};
