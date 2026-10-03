"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class OrderedAddress extends Model {
    static associate(models) {
      // Associate OrderedAddress with Order (One-to-One)
      OrderedAddress.belongsTo(models.Order, {
        foreignKey: "orderId",
        as: "order",
        onDelete: "CASCADE",
      });
    }
  }

  OrderedAddress.init(
    {
      orderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "Orders",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      fullName: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      addressLine1: {
        type: DataTypes.STRING,
      },
      addressLine2: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      landmark: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      city: {
        type: DataTypes.STRING,
      },
      state: {
        type: DataTypes.STRING,
      },
      pincode: {
        type: DataTypes.STRING,
      },
    },
    {
      sequelize,
      modelName: "OrderedAddress",
    },
  );

  return OrderedAddress;
};
