// import React, { useEffect, useState, useCallback } from "react";
// import { useDispatch, useSelector } from "react-redux";
// import { fetchProducts } from "../redux/Actions/productActions";
// import ProductCard from "./ProductCard";
// import { useNavigate } from "react-router-dom";
// import debounce from "lodash.debounce";
// import { Container } from "@mui/material";
// import CloseIcon from "@mui/icons-material/Close";

// const LiveSearchOverlay = ({ handleClose }) => {
//   const [query, setQuery] = useState("");
//   const dispatch = useDispatch();
//   const navigate = useNavigate();
//   const products = useSelector((state) => state.products.items);

//   const debouncedFetch = useCallback(
//     debounce((text) => {
//       dispatch(fetchProducts({ search: text }));
//     }, 500),
//     []
//   );

//   useEffect(() => {
//     if (query.length > 0) {
//       debouncedFetch(query);
//     }
//   }, [query]);

//   const handleKeyDown = (e) => {
//     if (e.key === "Enter" && query.trim()) {
//       navigate(`/search-details/${encodeURIComponent(query.trim())}`);
//       handleClose(); // 🔥 Close overlay on enter
//     }
//   };

//   return (
//     <div className="fixed top-0 left-0 w-full h-full bg-white z-50 overflow-y-auto">
//       {/* Sticky Search Bar */}
//       <div className="sticky top-0 bg-white p-4 z-10 flex items-center border-b">
//         <input
//           type="text"
//           value={query}
//           placeholder="Search for sweets..."
//           onChange={(e) => setQuery(e.target.value)}
//           onKeyDown={handleKeyDown}
//           className="w-full text-xl px-4 py-3 border rounded-xl shadow focus:outline-none"
//         />
//         <button onClick={handleClose} className="ml-4 text-gray-500 hover:text-black">
//           <CloseIcon />
//         </button>
//       </div>

//       {/* Product Results */}
//       <Container className="mt-4">
//         <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
//           {products?.length > 0 ? (
//             products.map((product) => (
//               <ProductCard key={product.id} product={product} />
//             ))
//           ) : (
//             <p className="text-center col-span-full text-gray-500">
//               No results found
//             </p>
//           )}
//         </div>
//       </Container>
//     </div>
//   );
// };

// export default LiveSearchOverlay;




import React, { useEffect, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchProducts } from "../redux/Actions/productActions";
import ProductCard from "./ProductCard";
import { useNavigate } from "react-router-dom";
import debounce from "lodash.debounce";
import { Container } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

const LiveSearchOverlay = ({ handleClose }) => {
  const [query, setQuery] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const products = useSelector((state) => state.products.items);

  const debouncedFetch = useCallback(
    debounce((text) => {
      dispatch(fetchProducts({ search: text }));
    }, 500),
    []
  );

  useEffect(() => {
    if (query.length > 0) {
      debouncedFetch(query);
    }
  }, [query]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && query.trim()) {
      navigate(`/search-details/${encodeURIComponent(query.trim())}`);
      handleClose();
    }
  };

  return (
    <div className="fixed top-0 left-0 w-full h-full bg-pink-50 z-50 overflow-y-auto transition-all duration-300 ease-in-out">
      {/* Sticky Search Bar */}
      <div className="sticky top-0 bg-pink-100 p-4 z-10 flex items-center border-b border-pink-300">
        <input
          type="text"
          value={query}
          placeholder="Search for sweets..."
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-full text-xl px-4 py-3 border border-pink-300 rounded-xl shadow focus:outline-none focus:ring-2 focus:ring-pink-400"
        />
        <button
          onClick={handleClose}
          className="ml-4 text-gray-600 hover:text-pink-600 transition-colors duration-200 cursor-pointer"
        >
          <CloseIcon />
        </button>
      </div>

      {/* Product Results */}
      <Container className="mt-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {products?.length > 0 ? (
            products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))
          ) : (
            <div className="col-span-full flex flex-col items-center justify-center text-center text-gray-600 mt-12">
              <img
                src="https://cdn-icons-png.flaticon.com/512/6134/6134065.png"
                alt="Not found"
                className="w-24 h-24 mb-4 animate-bounce"
              />
              <p className="text-xl font-semibold">Oops! No sweets found</p>
              <p className="text-sm text-gray-500">Try a different search term</p>
            </div>
          )}
        </div>
      </Container>
    </div>
  );
};

export default LiveSearchOverlay;
