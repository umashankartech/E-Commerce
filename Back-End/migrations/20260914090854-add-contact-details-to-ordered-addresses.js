"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("OrderedAddresses", "fullName", {
      type: Sequelize.STRING,
      allowNull: false,
    });

    await queryInterface.addColumn("OrderedAddresses", "phoneNumber", {
      type: Sequelize.STRING,
      allowNull: false,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("OrderedAddresses", "phoneNumber");

    await queryInterface.removeColumn("OrderedAddresses", "fullName");
  },
};
