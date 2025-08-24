import React from "react";
import { Dialog } from "@mui/material";
import { motion } from "framer-motion";

const categories = ["All", "Kaju", "Laddu", "DryFruits", "MysorePak"];

const FilterDrawer = ({
  open,
  onClose,
  selectedCategory,
  onSelectCategory,
}) => {
  return (
    <Dialog
      fullScreen
      open={open}
      onClose={onClose}
      sx={{
        display: { xs: "flex", md: "none" },
        alignItems: "flex-end",
        backgroundColor: "rgba(0,0,0,0.3)",
      }}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="bg-white w-full p-6 rounded-t-2xl"
      >
        <h2 className="text-xl font-semibold mb-4">Select Category</h2>
        <div className="flex flex-col space-y-3">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                onSelectCategory(cat);
                onClose();
              }}
              className={`py-3 text-center text-base font-medium rounded-md border transition-all duration-200 ${
                selectedCategory === cat
                  ? "bg-pink-600 text-white border-pink-600"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </motion.div>
    </Dialog>
  );
};

export default FilterDrawer;
