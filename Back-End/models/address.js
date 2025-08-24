'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Address extends Model {
    static associate(models) {
      // Each Address belongs to one User
      Address.belongsTo(models.User, { foreignKey: 'userId', as: 'user', onDelete: 'CASCADE' });
    }
  }

  Address.init(
    {
      addressLine1: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      addressLine2: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      landmark: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      city: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      state: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      pincode: {
        type: DataTypes.STRING,
        allowNull: true, // Optional
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false, // Required
        references: {
          model: 'Users',
          key: 'id',
        },
        onDelete: 'CASCADE', // If a user is deleted, delete their addresses
      },
    },
    {
      sequelize,
      modelName: 'Address',
      timestamps: true,
    }
  );

  return Address;
};
