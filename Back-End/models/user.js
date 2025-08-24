'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      // User has many Addresses
      User.hasMany(models.Address, { foreignKey: 'userId', as: 'addresses' });

      // User has many Carts
      User.hasMany(models.Cart, { foreignKey: 'userId', as: 'carts' });

      // User has many Orders
      User.hasMany(models.Order, { foreignKey: 'userId', as: 'orders' });
    }
  }

  User.init(
    {
      name: {
        type: DataTypes.STRING,
        allowNull: true, // Silent users might not have a name
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true, // Optional for silent users
        unique: true,
        validate: {
          isEmail: true,
        },
      },
      password: {
        type: DataTypes.STRING,
        allowNull: true, // Optional for silent users
      },
      sessionId: {
        type: DataTypes.STRING,
        allowNull: false, // Required for silent users
        unique: true, // Ensuring a unique session ID
      },
      refreshToken: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: true, // Optional for silent users
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true, // Default is true
      },
      isAdmin: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false, // Default is false
      },
    },
    {
      sequelize,
      modelName: 'User',
      timestamps: true,
    }
  );

  return User;
};
