'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Pincode extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  Pincode.init({
    code: DataTypes.STRING,
    shelfLife: DataTypes.INTEGER,
    shippingCharge: DataTypes.FLOAT,
    estimatedDays: DataTypes.INTEGER,
    extraCostPerKg: DataTypes.FLOAT,
    tax: DataTypes.FLOAT
  }, {
    sequelize,
    modelName: 'Pincode',
  });
  return Pincode;
};