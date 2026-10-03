import React, { useEffect, useState } from "react";

const initialFormData = {
  fullName: "",
  phoneNumber: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  addressType: "HOME",
  isDefault: false,
};

const AddressFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  address = null,
  loading = false,
}) => {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});

  const isEditMode = Boolean(address);

  useEffect(() => {
    if (address) {
      setFormData({
        fullName: address.fullName || "",
        phoneNumber: address.phoneNumber || "",
        addressLine1: address.addressLine1 || "",
        addressLine2: address.addressLine2 || "",
        landmark: address.landmark || "",
        city: address.city || "",
        state: address.state || "",
        pincode: address.pincode || "",
        addressType: address.addressType || "HOME",
        isDefault: address.isDefault || false,
      });
    } else {
      setFormData(initialFormData);
    }

    setErrors({});
  }, [address, isOpen]);

  if (!isOpen) {
    return null;
  }

  // ---------------------------------------
  // Validate individual field
  // ---------------------------------------
  const validateField = (name, value) => {
    let error = "";

    switch (name) {
      case "fullName":
        if (!value.trim()) {
          error = "Full name is required.";
        } else if (value.trim().length < 3) {
          error = "Full name must be at least 3 characters.";
        }
        break;

      case "phoneNumber":
        if (!value.trim()) {
          error = "Phone number is required.";
        } else if (!/^[6-9]\d{9}$/.test(value)) {
          error = "Please enter a valid 10-digit Indian phone number.";
        }
        break;

      case "addressLine1":
        if (!value.trim()) {
          error = "Address is required.";
        } else if (value.trim().length < 5) {
          error = "Please enter a more complete address.";
        }
        break;

      case "city":
        if (!value.trim()) {
          error = "City is required.";
        } else if (value.trim().length < 2) {
          error = "Please enter a valid city.";
        }
        break;

      case "state":
        if (!value.trim()) {
          error = "State is required.";
        } else if (value.trim().length < 2) {
          error = "Please enter a valid state.";
        }
        break;

      case "pincode":
        if (!value.trim()) {
          error = "Pincode is required.";
        } else if (!/^\d{6}$/.test(value)) {
          error = "Please enter a valid 6-digit pincode.";
        }
        break;

      case "addressType":
        if (!["HOME", "WORK", "OTHER"].includes(value)) {
          error = "Please select a valid address type.";
        }
        break;

      default:
        break;
    }

    return error;
  };

  // ---------------------------------------
  // Validate entire form
  // ---------------------------------------
  const validateForm = () => {
    const newErrors = {};

    const fieldsToValidate = [
      "fullName",
      "phoneNumber",
      "addressLine1",
      "city",
      "state",
      "pincode",
      "addressType",
    ];

    fieldsToValidate.forEach((field) => {
      const error = validateField(field, formData[field]);

      if (error) {
        newErrors[field] = error;
      }
    });

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // ---------------------------------------
  // Handle input changes
  // ---------------------------------------
  const handleChange = (e) => {
  const { name, value, type, checked } = e.target;

  let updatedValue = type === "checkbox" ? checked : value;

  if (name === "phoneNumber") {
    updatedValue = value.replace(/\D/g, "").slice(0, 10);
  }

  if (name === "pincode") {
    updatedValue = value.replace(/\D/g, "").slice(0, 6);
  }

  setFormData((prev) => ({
    ...prev,
    [name]: updatedValue,
  }));

  // Don't show validation errors while typing
  if (type !== "checkbox") {
    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  }
};

  // ---------------------------------------
  // Handle submit
  // ---------------------------------------
  const handleSubmit = (e) => {
    e.preventDefault();

    const isValid = validateForm();

    if (!isValid) {
      return;
    }

    onSubmit(formData);
  };

  // ---------------------------------------
  // Input class helper
  // ---------------------------------------
  const getInputClass = (fieldName) => {
    return `w-full border rounded-md p-2.5 focus:outline-none focus:ring-2 focus:ring-pink-400 ${
      errors[fieldName]
        ? "border-red-400 focus:ring-red-300"
        : "border-gray-300"
    }`;
  };

  return (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
    <div className="w-full max-w-2xl max-h-[92vh] overflow-hidden bg-white rounded-3xl shadow-2xl">

      {/* Header */}
      <div className="relative px-6 py-5 bg-gradient-to-r from-pink-50 to-white border-b border-pink-100">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            {isEditMode ? "Edit Address" : "Add New Address"}
          </h2>

          <p className="text-sm text-gray-500 mt-1">
            {isEditMode
              ? "Update your delivery details"
              : "Enter your delivery details"}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="absolute right-5 top-5 w-9 h-9 flex items-center justify-center
            rounded-full bg-white border border-gray-200 text-gray-500
            hover:bg-pink-50 hover:text-pink-600 hover:border-pink-200
            text-xl transition cursor-pointer disabled:opacity-50"
        >
          ×
        </button>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 space-y-5 overflow-y-auto max-h-[calc(92vh-145px)]"
      >

        {/* Full Name + Phone */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Full Name <span className="text-pink-500">*</span>
            </label>

            <input
              type="text"
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              className={getInputClass("fullName")}
              placeholder="Enter full name"
            />

            {errors.fullName && (
              <p className="text-red-500 text-xs mt-1.5">
                {errors.fullName}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Phone Number <span className="text-pink-500">*</span>
            </label>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                +91
              </span>

              <input
                type="tel"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={handleChange}
                maxLength={10}
                className={`${getInputClass(
                  "phoneNumber"
                )} pl-12`}
                placeholder="10-digit phone number"
              />
            </div>

            {errors.phoneNumber && (
              <p className="text-red-500 text-xs mt-1.5">
                {errors.phoneNumber}
              </p>
            )}
          </div>
        </div>

        {/* Address */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Address <span className="text-pink-500">*</span>
          </label>

          <input
            type="text"
            name="addressLine1"
            value={formData.addressLine1}
            onChange={handleChange}
            className={getInputClass("addressLine1")}
            placeholder="House / Flat / Building"
          />

          {errors.addressLine1 && (
            <p className="text-red-500 text-xs mt-1.5">
              {errors.addressLine1}
            </p>
          )}
        </div>

        {/* Address Line 2 + Landmark */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Street / Area
            </label>

            <input
              type="text"
              name="addressLine2"
              value={formData.addressLine2}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-xl p-3
                focus:outline-none focus:ring-2 focus:ring-pink-300
                focus:border-pink-400 transition"
              placeholder="Street / Area"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Landmark
            </label>

            <input
              type="text"
              name="landmark"
              value={formData.landmark}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-xl p-3
                focus:outline-none focus:ring-2 focus:ring-pink-300
                focus:border-pink-400 transition"
              placeholder="Nearby landmark"
            />
          </div>
        </div>

        {/* City + State */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              City <span className="text-pink-500">*</span>
            </label>

            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              className={getInputClass("city")}
              placeholder="City"
            />

            {errors.city && (
              <p className="text-red-500 text-xs mt-1.5">
                {errors.city}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              State <span className="text-pink-500">*</span>
            </label>

            <input
              type="text"
              name="state"
              value={formData.state}
              onChange={handleChange}
              className={getInputClass("state")}
              placeholder="State"
            />

            {errors.state && (
              <p className="text-red-500 text-xs mt-1.5">
                {errors.state}
              </p>
            )}
          </div>
        </div>

        {/* Pincode + Address Type */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Pincode <span className="text-pink-500">*</span>
            </label>

            <input
              type="text"
              name="pincode"
              value={formData.pincode}
              onChange={handleChange}
              maxLength={6}
              inputMode="numeric"
              className={getInputClass("pincode")}
              placeholder="6-digit pincode"
            />

            {errors.pincode && (
              <p className="text-red-500 text-xs mt-1.5">
                {errors.pincode}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Address Type
            </label>

            <select
              name="addressType"
              value={formData.addressType}
              onChange={handleChange}
              className={`${getInputClass(
                "addressType"
              )} bg-white cursor-pointer`}
            >
              <option value="HOME">Home</option>
              <option value="WORK">Work</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
        </div>

        {/* Default Address */}
        <label className="flex items-center gap-3 p-4 rounded-xl
          bg-pink-50 border border-pink-100 cursor-pointer
          hover:bg-pink-100/60 transition"
        >
          <input
            type="checkbox"
            name="isDefault"
            checked={formData.isDefault}
            onChange={handleChange}
            className="w-5 h-5 accent-pink-500 cursor-pointer"
          />

          <div>
            <p className="text-sm font-semibold text-gray-800">
              Set as default address
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Use this address automatically during checkout
            </p>
          </div>
        </label>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-5 border-t border-gray-100">

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-6 py-3 rounded-xl border border-gray-300
              text-gray-700 font-medium hover:bg-gray-50
              transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="px-7 py-3 rounded-xl bg-pink-600
              text-white font-semibold shadow-sm
              hover:bg-pink-700 hover:shadow-md
              transition cursor-pointer
              disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? "Saving..."
              : isEditMode
              ? "Update Address"
              : "Save Address"}
          </button>

        </div>
      </form>
    </div>
  </div>
);
};

export default AddressFormModal;