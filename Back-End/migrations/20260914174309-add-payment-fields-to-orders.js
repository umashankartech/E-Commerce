"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("Orders", "paymentStatus", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "pending",
    });

    await queryInterface.addColumn("Orders", "razorpayOrderId", {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn("Orders", "razorpayPaymentId", {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("Orders", "razorpayPaymentId");
    await queryInterface.removeColumn("Orders", "razorpayOrderId");
    await queryInterface.removeColumn("Orders", "paymentStatus");
  },
};
