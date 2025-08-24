"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert("Pincodes", [
      {
        code: "100001",
        shelfLife: 5, // estimatedDays (2) + 3
        shippingCharge: 50.0,
        estimatedDays: 2,
        extraCostPerKg: 10.0,
        tax: 5.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        code: "100002",
        shelfLife: 6, // estimatedDays (3) + 3
        shippingCharge: 60.0,
        estimatedDays: 3,
        extraCostPerKg: 12.0,
        tax: 4.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        code: "100003",
        shelfLife: 7, // estimatedDays (4) + 3
        shippingCharge: 70.0,
        estimatedDays: 4,
        extraCostPerKg: 15.0,
        tax: 6.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        code: "100004",
        shelfLife: 8, // estimatedDays (5) + 3
        shippingCharge: 80.0,
        estimatedDays: 5,
        extraCostPerKg: 18.0,
        tax: 7.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("Pincodes", null, {});
  },
};
