import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchProducts } from "../redux/Actions/productActions";
import { useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import { Container } from "@mui/material";
import ProductCard from "../components/ProductCard";
import FilterDrawer from "../components/FilterDrawer.jsx";
import { motion } from "framer-motion";

const categories = ["All", "Kaju", "Laddu", "Gifts", "SpecialSweets", "MysorePak"];

const Products = () => {
  const dispatch = useDispatch();
  const { items: products, totalPages } = useSelector(
    (state) => state.products
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterOpen, setFilterOpen] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false); // 👈 Scroll state

  const category = searchParams.get("category") || "All";
  const page = parseInt(searchParams.get("page")) || 0;

  useEffect(() => {
    dispatch(fetchProducts({ category, page }));
  }, [dispatch, category, page]);

  const handleCategoryChange = (newCategory) => {
    setIsScrolling(true);
    window.scrollTo({ top: 0, behavior: "smooth" });

    setTimeout(() => {
      setSearchParams({ category: newCategory, page: 0 });
      setIsScrolling(false);
    }, 500); // Delay to allow scroll to finish
  };

  const handlePageChange = (newPage) => {
    setIsScrolling(true);
    window.scrollTo({ top: 0, behavior: "smooth" });

    setTimeout(() => {
      setSearchParams({ category, page: newPage });
      setIsScrolling(false);
    }, 500); // Delay to allow scroll to finish
  };

  return (
    <Layout>
      <div className="min-h-screen">

        <Container>
          <div className="grid md:grid-cols-4 grid-cols-1 gap-4 py-10 relative z-0">
            {/* Desktop Sidebar */}
            <div className="md:col-span-1 hidden md:flex flex-col gap-3 pt-4 sticky top-24 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
              <h3 className="text-xl font-semibold mb-2">Categories</h3>
              <div className="flex flex-wrap gap-3 max-h-[300px] overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <motion.button
                    key={cat}
                    onClick={() => handleCategoryChange(cat)}
                    whileTap={{ scale: 0.95 }}
                    whileHover={{ scale: 1.03 }}
                    className={`px-4 py-1.5 rounded-full cursor-pointer border text-sm transition-colors duration-300 font-medium shadow-sm ${category === cat
                        ? "bg-pink-600 text-white border-pink-600 shadow-md"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-pink-100"
                      }`}
                  >
                    {cat}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Products */}
            {/* <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {isScrolling ? (
              <div className="col-span-full flex justify-center items-center py-10">
                <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : products.length > 0 ? (
              products.map((product, index) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))
            ) : (
              <p>No products available.</p>
            )}
          </div> */}

            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {isScrolling ? (
                <div className="col-span-full flex justify-center items-center py-10">
                  <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : products.length > 0 ? (
                products.map((product, index) => (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                  >
                    <ProductCard product={product} />
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full flex flex-col items-center justify-center py-20">
                  <div className="w-20 h-20 border-8 border-dashed border-pink-400 rounded-full animate-spin mb-6"></div>
                  <p className="text-2xl font-semibold text-gray-600">No products available</p>
                </div>
              )}
            </div>


            {/* Pagination */}
            {products.length > 0 &&
              <div className="md:col-span-4 flex justify-center items-center space-x-2 mt-6">
                <button
                  disabled={page === 0}
                  onClick={() => handlePageChange(page - 1)}
                  className="px-4 py-2 border rounded-md cursor-pointer bg-pink-400 text-white hover:bg-pink-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Prev
                </button>
                {[...Array(totalPages).keys()].map((num) => (
                  <button
                    key={num}
                    onClick={() => handlePageChange(num)}
                    disabled={page === num}
                    className={`px-4 py-2 border rounded-md cursor-pointer ${page === num
                        ? "bg-pink-500 text-white"
                        : "bg-pink-400 text-white hover:bg-pink-600"
                      }`}
                  >
                    {num + 1}
                  </button>
                ))}
                <button
                  disabled={page === totalPages - 1}
                  onClick={() => handlePageChange(page + 1)}
                  className="px-4 py-2 border rounded-md cursor-pointer bg-pink-400 text-white hover:bg-pink-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            }

          </div>

          {/* Mobile Filter Button */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 z-50">
            <button
              onClick={() => setFilterOpen(true)}
              className="w-full bg-pink-600 text-white py-4 text-lg font-semibold rounded-none shadow-md"
            >
              Filter
            </button>
          </div>

          {/* Filter Drawer */}
          <FilterDrawer
            open={isFilterOpen}
            onClose={() => setFilterOpen(false)}
            selectedCategory={category}
            onSelectCategory={handleCategoryChange}
          />
        </Container>
      </div>
    </Layout>
  );
};

export default Products;
