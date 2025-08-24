// import React, { useEffect, useState } from "react";
// import { useDispatch, useSelector } from "react-redux";
// import { fetchProducts, addProduct, updateProduct, deleteProduct } from "../redux/Actions/productActions";
// import Layout from "../components/Layout";
// import { Container } from "@mui/material";
// import ProductCard from "../components/ProductCard";

// const Admin = () => {
//   const dispatch = useDispatch();
//   const { items: products, currentPage, totalPages, status, error } = useSelector((state) => state.products);

//   const [showForm, setShowForm] = useState(false);
//   const [formData, setFormData] = useState({
//     name: "",
//     slug: "",
//     description: "",
//     category: "",
//     shelfLife: "",
//     isActive: true,
//     costs: [{ weight: "", cost: "" }],
//     image: null,
//   });
//   const [editingProductId, setEditingProductId] = useState(null);
//   const [formError, setFormError] = useState("");

//   const handleChange = (e) => {
//     const { name, value, type, checked } = e.target;
//     setFormData((prev) => ({
//       ...prev,
//       [name]: type === "checkbox" ? checked : value,
//     }));
//   };

//   const handleCostChange = (index, field, value) => {
//     const updatedCosts = [...formData.costs];
//     updatedCosts[index] = { ...updatedCosts[index], [field]: value };
//     setFormData((prev) => ({ ...prev, costs: updatedCosts }));
//   };

//   const handleAddCost = () => {
//     setFormData((prev) => ({
//       ...prev,
//       costs: [...prev.costs, { weight: "", cost: "" }],
//     }));
//   };

//   const handleDeleteCost = (index) => {
//     if (formData.costs.length > 1) {
//       const updatedCosts = [...formData.costs];
//       updatedCosts.splice(index, 1);
//       setFormData((prev) => ({ ...prev, costs: updatedCosts }));
//     }
//   };

//   const handleFileChange = (e) => {
//     setFormData((prev) => ({ ...prev, image: e.target.files[0] }));
//   };

//   const validateForm = () => {
//     if (!formData.name.trim() || !formData.slug.trim() || !formData.description.trim() || !formData.category.trim()) {
//       setFormError("Please fill in all required fields.");
//       return false;
//     }
//     for (let cost of formData.costs) {
//       if (!cost.weight || !cost.cost) {
//         setFormError("Please fill in all cost fields.");
//         return false;
//       }
//     }
//     setFormError("");
//     return true;
//   };

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     if (!validateForm()) {
//       return;
//     }

//     const payload = new FormData();
//     Object.entries(formData).forEach(([key, value]) => {
//       if (key === "costs") {
//         const formattedCosts = value.map((cost) => ({
//           weight: parseFloat(cost.weight) || 0,
//           cost: parseFloat(cost.cost) || 0,
//         }));
//         payload.append(key, JSON.stringify(formattedCosts));
//       } else {
//         payload.append(key, value);
//       }
//     });

//     if (editingProductId) {
//       dispatch(updateProduct({ productId: editingProductId, formData: payload }));
//     } else {
//       dispatch(addProduct(payload));
//     }

//     setFormData({
//       name: "",
//       slug: "",
//       description: "",
//       category: "",
//       shelfLife: "",
//       isActive: true,
//       costs: [{ weight: "", cost: "" }],
//       image: null,
//     });
//     setEditingProductId(null);
//     setShowForm(false);
//   };

//   const handleEdit = (product) => {
//     setFormData({
//       name: product.name,
//       slug: product.slug,
//       description: product.description,
//       category: product.category,
//       shelfLife: product.shelfLife,
//       isActive: product.isActive,
//       costs: product.costs || [{ weight: "", cost: "" }],
//       image: null,
//     });
//     setEditingProductId(product.id);
//     setShowForm(true);
//   };

//   const handleDelete = (id) => {
//     dispatch(deleteProduct(id));
//   };

//   useEffect(() => {
//     dispatch(fetchProducts({}));
//   }, [dispatch]);

//   const handlePageChange = (pageNumber) => {
//     dispatch(fetchProducts({ page: pageNumber }));
//   };

//   return (
//     <Layout>
//       <Container>
//         <div className="p-4">
//           <h1 className="text-2xl font-bold mb-4">Products Management</h1>

//           <button
//             className="bg-pink-400 text-white px-4 py-2 rounded mb-4"
//             onClick={() => setShowForm(true)}
//           >
//             Add New Product
//           </button>

//           {status === "loading" && <p>Loading...</p>}
//           {error && <p className="text-red-500">{error}</p>}

//           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
//             {products?.map((product) => (
//               <div key={product.id} className="border rounded p-4 shadow relative">
//                 <ProductCard product={product} />
//                 <div className="absolute top-2 right-2 flex gap-2">
//                   <button
//                     onClick={() => handleEdit(product)}
//                     className="bg-yellow-400 px-2 py-1 rounded"
//                   >
//                     Edit
//                   </button>
//                   <button
//                     onClick={() => handleDelete(product.id)}
//                     className="bg-red-500 text-white px-2 py-1 rounded"
//                   >
//                     Delete
//                   </button>
//                 </div>
//               </div>
//             ))}
//           </div>

//           <div className="flex justify-center mt-6">
//             {Array.from({ length: totalPages }).map((_, idx) => (
//               <button
//                 key={idx}
//                 onClick={() => handlePageChange(idx)}
//                 className={`mx-1 px-3 py-1 rounded ${idx === currentPage ? "bg-pink-400 text-white" : "bg-gray-300"}`}
//               >
//                 {idx + 1}
//               </button>
//             ))}
//           </div>

//           {showForm && (
//             <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
//               <div className="bg-white p-6 rounded w-[400px] overflow-y-auto max-h-[90vh]">
//                 <h2 className="text-xl font-bold mb-4">{editingProductId ? "Edit Product" : "Add Product"}</h2>
//                 {formError && <p className="text-red-500 mb-2">{formError}</p>}
//                 <form onSubmit={handleSubmit} className="flex flex-col gap-3">
//                   <input
//                     type="text"
//                     name="name"
//                     value={formData.name}
//                     onChange={handleChange}
//                     placeholder="Name*"
//                     className="border p-2 rounded"
//                   />
//                   <input
//                     type="text"
//                     name="slug"
//                     value={formData.slug}
//                     onChange={handleChange}
//                     placeholder="Slug*"
//                     className="border p-2 rounded"
//                   />
//                   <textarea
//                     name="description"
//                     value={formData.description}
//                     onChange={handleChange}
//                     placeholder="Description*"
//                     className="border p-2 rounded"
//                   />
//                   <input
//                     type="text"
//                     name="category"
//                     value={formData.category}
//                     onChange={handleChange}
//                     placeholder="Category*"
//                     className="border p-2 rounded"
//                   />
//                   <input
//                     type="number"
//                     name="shelfLife"
//                     value={formData.shelfLife}
//                     onChange={handleChange}
//                     placeholder="Shelf Life (days)"
//                     className="border p-2 rounded"
//                   />
//                   <div>
//                     <label className="flex items-center gap-2">
//                       <input
//                         type="checkbox"
//                         name="isActive"
//                         checked={formData.isActive}
//                         onChange={handleChange}
//                       />
//                       Active
//                     </label>
//                   </div>

//                   <div>
//                     <p className="font-semibold">Costs*:</p>
//                     {formData.costs.map((cost, idx) => (
//                       <div key={idx} className="flex gap-2 mb-2 items-center">
//                         <input
//                           type="text"
//                           value={cost.weight}
//                           onChange={(e) => handleCostChange(idx, "weight", e.target.value)}
//                           placeholder="Weight"
//                           className="border p-1 rounded w-[45%]"
//                         />
//                         <input
//                           type="text"
//                           value={cost.cost}
//                           onChange={(e) => handleCostChange(idx, "cost", e.target.value)}
//                           placeholder="Cost"
//                           className="border p-1 rounded w-[45%]"
//                         />
//                         {formData.costs.length > 1 && (
//                           <button
//                             type="button"
//                             onClick={() => handleDeleteCost(idx)}
//                             className="text-red-500 text-sm"
//                           >
//                             ✕
//                           </button>
//                         )}
//                       </div>
//                     ))}
//                     <button
//                       type="button"
//                       onClick={handleAddCost}
//                       className="text-blue-500 underline text-sm"
//                     >
//                       + Add More Cost
//                     </button>
//                   </div>

//                   <input type="file" onChange={handleFileChange} />

//                   <div className="flex gap-2 mt-4">
//                     <button
//                       type="submit"
//                       className="bg-green-500 text-white px-4 py-2 rounded w-full"
//                     >
//                       {editingProductId ? "Update" : "Add"}
//                     </button>
//                     <button
//                       type="button"
//                       onClick={() => {
//                         setShowForm(false);
//                         setEditingProductId(null);
//                         setFormError("");
//                       }}
//                       className="bg-gray-500 text-white px-4 py-2 rounded w-full"
//                     >
//                       Cancel
//                     </button>
//                   </div>
//                 </form>
//               </div>
//             </div>
//           )}
//         </div>
//       </Container>
//     </Layout>
//   );
// };

// export default Admin;



import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchProducts, addProduct, updateProduct, deleteProduct } from "../redux/Actions/productActions";
import Layout from "../components/Layout";
import { Container } from "@mui/material";
import ProductCard from "../components/ProductCard";

const Admin = () => {
  const dispatch = useDispatch();
  const { items: products, currentPage, totalPages, status, error } = useSelector((state) => state.products);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    category: "",
    shelfLife: "",
    isActive: true,
    costs: [{ weight: "", cost: "" }],
    image: null,
  });
  const [editingProductId, setEditingProductId] = useState(null);
  const [formError, setFormError] = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleCostChange = (index, field, value) => {
    const updatedCosts = [...formData.costs];
    updatedCosts[index] = { ...updatedCosts[index], [field]: value };
    setFormData((prev) => ({ ...prev, costs: updatedCosts }));
  };

  const handleAddCost = () => {
    setFormData((prev) => ({
      ...prev,
      costs: [...prev.costs, { weight: "", cost: "" }],
    }));
  };

  const handleDeleteCost = (index) => {
    if (formData.costs.length > 1) {
      const updatedCosts = [...formData.costs];
      updatedCosts.splice(index, 1);
      setFormData((prev) => ({ ...prev, costs: updatedCosts }));
    }
  };

  const handleFileChange = (e) => {
    setFormData((prev) => ({ ...prev, image: e.target.files[0] }));
  };

  const validateForm = () => {
    if (!formData.name.trim() || !formData.slug.trim() || !formData.description.trim() || !formData.category.trim()) {
      setFormError("Please fill in all required fields.");
      return false;
    }
    for (let cost of formData.costs) {
      if (!cost.weight || !cost.cost) {
        setFormError("Please fill in all cost fields.");
        return false;
      }
    }
    setFormError("");
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const payload = new FormData();
      
      // Append all fields
      Object.entries(formData).forEach(([key, value]) => {
        if (key === 'costs') {
          const formattedCosts = value.map(cost => ({
            weight: parseFloat(cost.weight) || 0,
            cost: parseFloat(cost.cost) || 0
          }));
          payload.append(key, JSON.stringify(formattedCosts));
        } else if (key !== 'image') {
          payload.append(key, value);
        }
      });
      
      if (formData.image) {
        payload.append('image', formData.image);
      }

      if (editingProductId) {
        await dispatch(updateProduct({ 
          productId: editingProductId, 
          formData: payload 
        }));
      } else {
        await dispatch(addProduct(payload));
      }

      // Refresh the product list
      await dispatch(fetchProducts({}));

      // Reset form
      setFormData({
        name: "",
        slug: "",
        description: "",
        category: "",
        shelfLife: "",
        isActive: true,
        costs: [{ weight: "", cost: "" }],
        image: null,
      });
      setEditingProductId(null);
      setShowForm(false);
      setFormError("");
    } catch (error) {
      setFormError("Operation failed. Please try again.");
      console.error("Product operation error:", error);
    }
  };

  const handleEdit = (product) => {
    setFormData({
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: product.category,
      shelfLife: product.shelfLife,
      isActive: product.isActive,
      costs: product.costs || [{ weight: "", cost: "" }],
      image: null,
    });
    setEditingProductId(product.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    try {
      await dispatch(deleteProduct(id));
      dispatch(fetchProducts({})); // Refresh the product list
    } catch (error) {
      console.error("Delete error:", error);
    }
  };

  useEffect(() => {
    dispatch(fetchProducts({}));
  }, [dispatch]);

  const handlePageChange = (pageNumber) => {
    dispatch(fetchProducts({ page: pageNumber }));
  };

  return (
    <Layout>
      <Container>
        <div className="p-4">
          <h1 className="text-2xl font-bold mb-4">Products Management</h1>

          <button
            className="bg-pink-400 text-white px-4 py-2 rounded mb-4"
            onClick={() => setShowForm(true)}
          >
            Add New Product
          </button>

          {status === "loading" && !showForm && <p>Loading products...</p>}
          {error && <p className="text-red-500">{error}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {products.map((product) => (
              <div key={product.id} className="rounded p-4 shadow relative">
                <ProductCard product={product} />
                <div className="absolute top-2 right-2 flex gap-2">
                  <button
                    onClick={() => handleEdit(product)}
                    className="bg-yellow-400 px-2 py-1 rounded"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(product.id)}
                    className="bg-red-500 text-white px-2 py-1 rounded"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center mt-6">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                onClick={() => handlePageChange(idx)}
                className={`mx-1 px-3 py-1 rounded ${idx === currentPage ? "bg-pink-400 text-white" : "bg-gray-300"}`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {showForm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-6 rounded w-[400px] overflow-y-auto max-h-[90vh]">
                <h2 className="text-xl font-bold mb-4">{editingProductId ? "Edit Product" : "Add Product"}</h2>
                {formError && <p className="text-red-500 mb-2">{formError}</p>}
                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Name*"
                    className="border p-2 rounded"
                    required
                  />
                  <input
                    type="text"
                    name="slug"
                    value={formData.slug}
                    onChange={handleChange}
                    placeholder="Slug*"
                    className="border p-2 rounded"
                    required
                  />
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Description*"
                    className="border p-2 rounded"
                    required
                  />
                  <input
                    type="text"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    placeholder="Category*"
                    className="border p-2 rounded"
                    required
                  />
                  <input
                    type="number"
                    name="shelfLife"
                    value={formData.shelfLife}
                    onChange={handleChange}
                    placeholder="Shelf Life (days)"
                    className="border p-2 rounded"
                  />
                  <div>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="isActive"
                        checked={formData.isActive}
                        onChange={handleChange}
                      />
                      Active
                    </label>
                  </div>

                  <div>
                    <p className="font-semibold">Costs*:</p>
                    {formData.costs.map((cost, idx) => (
                      <div key={idx} className="flex gap-2 mb-2 items-center">
                        <input
                          type="text"
                          value={cost.weight}
                          onChange={(e) => handleCostChange(idx, "weight", e.target.value)}
                          placeholder="Weight"
                          className="border p-1 rounded w-[45%]"
                          required
                        />
                        <input
                          type="text"
                          value={cost.cost}
                          onChange={(e) => handleCostChange(idx, "cost", e.target.value)}
                          placeholder="Cost"
                          className="border p-1 rounded w-[45%]"
                          required
                        />
                        {formData.costs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCost(idx)}
                            className="text-red-500 text-sm"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddCost}
                      className="text-blue-500 underline text-sm"
                    >
                      + Add More Cost
                    </button>
                  </div>

                  <div className="mt-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Image
                    </label>
                    <input 
                      type="file" 
                      onChange={handleFileChange} 
                      className="block w-full text-sm text-gray-500
                        file:mr-4 file:py-2 file:px-4
                        file:rounded-md file:border-0
                        file:text-sm file:font-semibold
                        file:bg-pink-50 file:text-pink-700
                        hover:file:bg-pink-100"
                    />
                  </div>

                  <div className="flex gap-2 mt-4">
                    <button
                      type="submit"
                      className="bg-green-500 text-white px-4 py-2 rounded w-full hover:bg-green-600 disabled:opacity-50"
                      disabled={status === "loading"}
                    >
                      {status === "loading" ? (
                        <span className="flex items-center justify-center">
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Processing...
                        </span>
                      ) : editingProductId ? "Update" : "Add"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingProductId(null);
                        setFormError("");
                      }}
                      className="bg-gray-500 text-white px-4 py-2 rounded w-full hover:bg-gray-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </Container>
    </Layout>
  );
};

export default Admin;