import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Container } from "@mui/material";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import { FaPlus } from "react-icons/fa";

import Layout from "../components/Layout";
import AddressCard from "../components/AddressCard";
import AddressFormModal from "../components/AddressFormModal";

import {
  fetchAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} from "../redux/Actions/addressActions.jsx";

const Address = () => {
  const dispatch = useDispatch();

  const { addresses, status, error } = useSelector(
    (state) => state.address
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(null);

  useEffect(() => {
    dispatch(fetchAddresses());
  }, [dispatch]);

  const handleAddAddress = () => {
    setSelectedAddress(null);
    setIsModalOpen(true);
  };

  const handleEditAddress = (address) => {
    setSelectedAddress(address);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedAddress(null);
  };

  const handleSubmitAddress = async (addressData) => {
    let result;

    if (selectedAddress) {
      result = await dispatch(
        updateAddress({
          addressId: selectedAddress.id,
          addressData,
        })
      );
    } else {
      result = await dispatch(addAddress(addressData));
    }

    if (
      updateAddress.fulfilled.match(result) ||
      addAddress.fulfilled.match(result)
    ) {
      Swal.fire({
        title: selectedAddress
          ? "Address Updated!"
          : "Address Added!",
        text: selectedAddress
          ? "Your address has been updated successfully."
          : "Your new address has been added successfully.",
        icon: "success",
        customClass: {
          popup: "swal2-pink",
          confirmButton: "swal2-confirm-pink",
        },
        confirmButtonText: "Okay",
      });

      handleCloseModal();
    }
  };

  const handleDeleteAddress = (addressId) => {
    Swal.fire({
      title: "Are you sure?",
      text: "This address will be permanently deleted.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
      customClass: {
        popup: "swal2-pink",
        confirmButton: "swal2-confirm-pink",
        cancelButton: "swal2-cancel-pink",
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        const response = await dispatch(deleteAddress(addressId));

        if (deleteAddress.fulfilled.match(response)) {
          // Backend may promote another address as default,
          // so fetch the latest addresses from the database.
          dispatch(fetchAddresses());

          Swal.fire({
            title: "Deleted!",
            text: "Your address has been deleted successfully.",
            icon: "success",
            customClass: {
              popup: "swal2-pink",
              confirmButton: "swal2-confirm-pink",
            },
            confirmButtonText: "Okay",
          });
        }
      }
    });
  };

  return (
    <Layout>
      <div>
        <Container>
          <div className="container mx-auto py-8 px-4">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-3xl font-bold text-gray-800">
                  My Addresses
                </h2>
                <p className="text-gray-500 mt-1">
                  Manage your saved delivery addresses
                </p>
              </div>

              <button
                onClick={handleAddAddress}
                className="flex items-center gap-2 px-5 py-3 bg-pink-600 text-white rounded-full font-semibold hover:bg-pink-700 transition cursor-pointer shadow-md"
              >
                <FaPlus size={14} />
                Add New Address
              </button>
            </div>

            {/* Error */}
            {status === "failed" && error && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-600">
                {typeof error === "object"
                  ? error.message || "Something went wrong."
                  : error}
              </div>
            )}

            {/* Loading */}
            {status === "loading" && addresses.length === 0 && (
              <div className="flex justify-center items-center py-20">
                <div className="w-10 h-10 border-4 border-pink-200 border-t-pink-600 rounded-full animate-spin" />
              </div>
            )}

            {/* No Addresses */}
            {status !== "loading" && addresses.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center text-center mt-16 p-10 bg-white rounded-2xl shadow-md border border-pink-100"
              >
                <div className="w-20 h-20 flex items-center justify-center bg-pink-100 rounded-full mb-5">
                  <FaPlus className="text-pink-600 text-2xl" />
                </div>

                <h3 className="text-2xl font-bold text-gray-800 mb-2">
                  No Saved Addresses
                </h3>

                <p className="text-gray-500 mb-6">
                  Add an address to make checkout faster and easier.
                </p>

                <button
                  onClick={handleAddAddress}
                  className="px-6 py-3 bg-pink-600 text-white rounded-full text-lg font-semibold hover:bg-pink-700 transition cursor-pointer"
                >
                  Add Your First Address
                </button>
              </motion.div>
            )}

            {/* Address List */}
            {addresses.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {addresses.map((address, index) => (
                  <motion.div
                    key={address.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: index * 0.08,
                    }}
                  >
                    <AddressCard
                      address={address}
                      onEdit={handleEditAddress}
                      onDelete={handleDeleteAddress}
                    />
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </Container>
      </div>

      {/* Add / Edit Address Modal */}
      <AddressFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSubmitAddress}
        address={selectedAddress}
        loading={status === "loading"}
      />
    </Layout>
  );
};

export default Address;