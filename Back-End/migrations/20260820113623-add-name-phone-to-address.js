'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Addresses', 'fullName', {
      type: Sequelize.STRING,
      allowNull: false,
    });

    await queryInterface.addColumn('Addresses', 'phoneNumber', {
      type: Sequelize.STRING,
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Addresses', 'fullName');
    await queryInterface.removeColumn('Addresses', 'phoneNumber');
  },
};