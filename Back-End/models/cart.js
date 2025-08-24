'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Cart extends Model {
    static associate(models) {
      // Each Cart belongs to one User
      Cart.belongsTo(models.User, { foreignKey: 'userId', as: 'user', onDelete: 'CASCADE' });
    }
  }

  Cart.init(
    {
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false, // Required
        references: {
          model: 'Users',
          key: 'id',
        },
        onDelete: 'CASCADE', // Delete cart when the user is deleted
      },
      totalCost: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      totalWeight: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      costForWeight: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      shippingCharge: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      tax: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      finalTotal: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true, // Default active cart
      },
    },
    {
      sequelize,
      modelName: 'Cart',
      timestamps: true,
    }
  );

  return Cart;
};
