'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CartItem extends Model {
    static associate(models) {
      CartItem.belongsTo(models.Cart, { foreignKey: 'cartId', as: 'cart' });
    }
  }

  CartItem.init(
    {
      cartId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Carts',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      productId: { // ✅ Add productId field here
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Products', // Ensure this matches the actual table name in DB
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      image: DataTypes.STRING,
      slug: DataTypes.STRING,
      description: DataTypes.TEXT,
      category: DataTypes.STRING,
      shelfLife: DataTypes.INTEGER,
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      cost: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      totalCost: {
        type: DataTypes.FLOAT, // Auto-calculated before saving
      },
      weight: DataTypes.FLOAT,
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: 'CartItem',
      hooks: {
        beforeSave: (cartItem) => {
          cartItem.totalCost = cartItem.cost * cartItem.quantity;
        },
      },
    }
  );

  return CartItem;
};
