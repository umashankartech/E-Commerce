import React from "react";

const AddressCard = ({
  address,
  onEdit,
  onDelete,
  onSelect,
  isSelected = false,
  showActions = true,
  selectable = false,
}) => {
  return (
    <div
      className={`relative bg-white rounded-2xl shadow-md p-5 transition-all duration-300
        ${
          isSelected
            ? "border-2 border-pink-500 shadow-lg"
            : "border border-gray-200 hover:shadow-lg"
        }
        ${selectable ? "cursor-pointer" : ""}`}
      onClick={() => {
        if (selectable && onSelect) {
          onSelect(address);
        }
      }}
    >
      {/* Top Section */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-gray-800">
            {address.addressType}
          </span>

          {address.isDefault && (
            <span className="text-xs font-semibold bg-green-100 text-green-700 px-2 py-1 rounded-full">
              Default
            </span>
          )}
        </div>

        {selectable && (
          <div
            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center
              ${
                isSelected
                  ? "border-pink-500"
                  : "border-gray-400"
              }`}
          >
            {isSelected && (
              <div className="w-2.5 h-2.5 rounded-full bg-pink-500" />
            )}
          </div>
        )}
      </div>

      {/* Address Details */}
      <div className="text-gray-700 text-sm space-y-1">
        <p className="font-semibold text-gray-900">
          {address.fullName}
        </p>

        <p>{address.phoneNumber}</p>

        <p>
          {address.addressLine1}
          {address.addressLine2 && `, ${address.addressLine2}`}
        </p>

        {address.landmark && (
          <p>
            Landmark: {address.landmark}
          </p>
        )}

        <p>
          {address.city}, {address.state} - {address.pincode}
        </p>
      </div>

      {/* Actions */}
      {showActions && (
        <div className="flex gap-3 mt-4 pt-3 border-t border-gray-100">
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(address);
              }}
              className="text-sm font-medium text-pink-600 hover:text-pink-700 cursor-pointer transition"
            >
              Edit
            </button>
          )}

          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(address.id);
              }}
              className="text-sm font-medium text-red-500 hover:text-red-600 cursor-pointer transition"
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default AddressCard;