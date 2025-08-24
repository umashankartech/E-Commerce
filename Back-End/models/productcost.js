"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class ProductCost extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
       // ProductCost belongs to Product
       ProductCost.belongsTo(models.Product, {
        foreignKey: 'productId',
        as: 'product',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      });
    }
  }
  ProductCost.init(
    {
      productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      weight: DataTypes.FLOAT,
      cost: DataTypes.FLOAT,
    },
    {
      sequelize,
      modelName: "ProductCost",
    }
  );
  return ProductCost;
};
