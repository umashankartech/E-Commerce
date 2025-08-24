'use strict';
/** @type {import('sequelize-cli').Migration} */

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Carts', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id',
        },
        onDelete: 'CASCADE', // Delete cart when the user is deleted
      },
      totalCost: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      totalWeight: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      costForWeight: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      shippingCharge: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      tax: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      finalTotal: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true, // Default active cart
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Carts');
  },
};
