'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class OrderedItem extends Model {
    static associate(models) {
      // Associate OrderedItem with Order (Many-to-One)
      OrderedItem.belongsTo(models.Order, {
        foreignKey: 'orderId',
        as: 'order',
        onDelete: 'CASCADE',
      });
    }
  }

  OrderedItem.init(
    {
      orderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Orders',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      productId: {
        type: DataTypes.INTEGER,
        allowNull: true, // No FK constraint
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      slug: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      category: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      shelfLife: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      cost: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      totalCost: {
        type: DataTypes.FLOAT,
      },
      weight: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'OrderedItem',
      hooks: {
        beforeSave: (orderedItem) => {
          orderedItem.totalCost = orderedItem.cost * orderedItem.quantity;
        },
      },
    }
  );

  return OrderedItem;
};
