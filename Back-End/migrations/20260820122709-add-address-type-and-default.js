"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("Addresses", "addressType", {
      type: Sequelize.ENUM("HOME", "WORK", "OTHER"),
      allowNull: false,
      defaultValue: "HOME",
    });

    await queryInterface.addColumn("Addresses", "isDefault", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("Addresses", "isDefault");
    await queryInterface.removeColumn("Addresses", "addressType");

    // PostgreSQL: remove the ENUM type created by Sequelize
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_Addresses_addressType";'
    );
  },
};