'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Add a new temporary float column
    await queryInterface.addColumn('ProductCosts', 'weight_temp', {
      type: Sequelize.FLOAT,
      allowNull: true,
    });

    // 2. Copy and cast string values from 'weight' -> 'weight_temp'
    await queryInterface.sequelize.query(`
      UPDATE "ProductCosts"
      SET weight_temp = CAST(weight AS DOUBLE PRECISION)
    `);

    // 3. Remove the old 'weight' column
    await queryInterface.removeColumn('ProductCosts', 'weight');

    // 4. Rename 'weight_temp' to 'weight'
    await queryInterface.renameColumn('ProductCosts', 'weight_temp', 'weight');
  },

  async down(queryInterface, Sequelize) {
    // 1. Add a temporary string column
    await queryInterface.addColumn('ProductCosts', 'weight_temp', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    // 2. Copy values from float column 'weight' to 'weight_temp' as text
    await queryInterface.sequelize.query(`
      UPDATE "ProductCosts"
      SET weight_temp = weight::TEXT
    `);

    // 3. Remove the float 'weight' column
    await queryInterface.removeColumn('ProductCosts', 'weight');

    // 4. Rename 'weight_temp' back to 'weight'
    await queryInterface.renameColumn('ProductCosts', 'weight_temp', 'weight');
  }
};

