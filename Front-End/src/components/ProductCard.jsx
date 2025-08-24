import React, { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  addToCart,
  updateCartItem,
  removeCartItem,
  fetchCartItems,
} from "../redux/Actions/cartActions";

const ProductCard = ({ product }) => {
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.cart.cartItems);
  const imageUrl = `http://localhost:8000/${product.image}`;

  const availableWeights = product.costs.map((cost) => cost.weight);
  const [selectedWeight, setSelectedWeight] = useState(availableWeights[0] || 0);
  const [showAdded, setShowAdded] = useState(false);

  const selectedCost =
    product.costs?.find((cost) => Number(cost.weight) === Number(selectedWeight))?.cost || 0;

  const cartItem = useMemo(() => {
    return cartItems?.find(
      (item) =>
        item.productId === product.id &&
        Number(item.weight) === Number(selectedWeight)
    );
  }, [cartItems, product.id, selectedWeight]);

  const add = () => {
    dispatch(
      addToCart({
        productId: product.id,
        weight: Number(selectedWeight),
        quantity: 1,
      })
    ).then(() => {
      dispatch(fetchCartItems());
      setShowAdded(true);
      setTimeout(() => setShowAdded(false), 1500);
    });
  };

  const decreaseQuantity = () => {
    if (cartItem.quantity === 1) {
      dispatch(
        removeCartItem({
          productId: product.id,
          weight: Number(selectedWeight),
        })
      ).then(() => dispatch(fetchCartItems()));
    } else {
      dispatch(
        updateCartItem({
          productId: product.id,
          weight: Number(selectedWeight),
          quantity: Number(cartItem.quantity) - 1,
        })
      ).then(() => dispatch(fetchCartItems()));
    }
  };

  const increaseQuantity = () => {
    dispatch(
      updateCartItem({
        productId: product.id,
        weight: Number(selectedWeight),
        quantity: Number(cartItem.quantity) + 1,
      })
    ).then(() => dispatch(fetchCartItems()));
  };

  return (
    <div className="relative rounded-2xl shadow-md hover:shadow-xl transition-transform duration-300 hover:scale-105 bg-white overflow-hidden">
      {/* Full-bleed image with rounded top only */}
      <img
        src={imageUrl}
        alt={product.name}
        className="w-full h-40 object-cover rounded-t-2xl"
      />

      <div className="p-4">
        <p className="text-lg font-semibold text-gray-800">{product.name}</p>
        <p className="text-xl font-bold text-pink-600 mt-1">₹ {selectedCost}</p>

        <select
          className="bg-pink-50 text-gray-700 cursor-pointer mt-3 p-2 w-full rounded-md focus:outline-none focus:ring-2 focus:ring-pink-400 transition-all appearance-none"
          value={selectedWeight}
          onChange={(e) => setSelectedWeight(Number(e.target.value))}
        >
          {product.costs.map((cost) => (
            <option key={cost.id} value={cost.weight}>
              {Number(cost.weight) === 1 ? "1 kg" : `${cost.weight} kg`}
            </option>
          ))}
        </select>

        {/* Cart Buttons */}
        {cartItem ? (
          <div className="mt-4 flex justify-center">
            <div className="flex items-center bg-pink-500 rounded-full px-5 py-2 shadow-md hover:shadow-lg transition-all">
              <button
                onClick={decreaseQuantity}
                className="text-white text-xl cursor-pointer font-bold px-2 hover:scale-110 transition"
              >
                −
              </button>
              <span className="text-white text-lg font-semibold px-4">
                {cartItem.quantity}
              </span>
              <button
                onClick={increaseQuantity}
                className="text-white text-xl font-bold cursor-pointer px-2 hover:scale-110 transition"
              >
                +
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={add}
            className="mt-4 w-full bg-pink-500 text-white py-2 cursor-pointer rounded-md font-medium hover:bg-pink-600 transition-all"
          >
            Add to Cart
          </button>
        )}
      </div>

      {/* "✔ Added!" badge */}
      {showAdded && (
        <div className="absolute top-3 right-3 bg-green-500 text-white text-xs font-semibold px-3 py-1 rounded-full shadow animate-bounce">
          ✔ Added!
        </div>
      )}
    </div>
  );
};

export default ProductCard;
