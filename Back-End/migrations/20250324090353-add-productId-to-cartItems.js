'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('CartItems', 'productId', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'Products', // Ensure this matches your actual table name
        key: 'id',
      },
      onDelete: 'CASCADE',
      after: 'cartId', // ✅ Ensures productId is added after cartId
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('CartItems', 'productId');
  }
};
