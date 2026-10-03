"use strict";

const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Address extends Model {
    static associate(models) {
      Address.belongsTo(models.User, {
        foreignKey: "userId",
        as: "user",
        onDelete: "CASCADE",
      });
    }
  }

  Address.init(
    {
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
        allowNull: false,
      },

      addressLine2: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      landmark: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      city: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      state: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      pincode: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      addressType: {
        type: DataTypes.ENUM("HOME", "WORK", "OTHER"),
        allowNull: false,
        defaultValue: "HOME",
      },

      isDefault: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "Users",
          key: "id",
        },
        onDelete: "CASCADE",
      },
    },
    {
      sequelize,
      modelName: "Address",
      timestamps: true,
    }
  );

  return Address;
};