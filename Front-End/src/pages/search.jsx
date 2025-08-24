import React, { useEffect } from "react";
import { useParams } from "react-router-dom";
import { fetchProducts } from "../redux/Actions/productActions";
import { useDispatch, useSelector } from "react-redux";
import ProductCard from "../components/ProductCard";
import Layout from "../components/Layout";
import { Container } from "@mui/material";

const SearchDetails = () => {
  const { query } = useParams();
  const dispatch = useDispatch();
  const products = useSelector((state) => state.products.items);

  useEffect(() => {
    if (query) {
      dispatch(fetchProducts({ search: query }));
    }
  }, [query]);

  return (
    <Layout>
      <Container>
        <div className="px-4 py-6">
          <h1 className="text-2xl font-bold mb-4">
            Search Results for "<span className="text-pink-600">{query}</span>"
          </h1>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products?.length > 0 ? (
              products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))
            ) : (
              <p className="text-gray-500 col-span-full">No products found.</p>
            )}
          </div>
        </div>
      </Container>
    </Layout>
  );
};

export default SearchDetails;
