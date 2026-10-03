import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchOrders } from "../redux/Actions/orderActions.jsx";
import Layout from "../components/Layout";

const Orders = () => {
  const dispatch = useDispatch();

  const { isAuthenticated } = useSelector((state) => state.user);

  const { orders, status, error } = useSelector(
    (state) => state.order
  );

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchOrders());
    }
  }, [isAuthenticated, dispatch]);

  if (status === "loading") {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-[60vh]">
          <p>Loading orders...</p>
        </div>
      </Layout>
    );
  }

  if (status === "failed") {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-[60vh]">
          <p>{error}</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-semibold mb-6">
          My Orders
        </h1>

        {orders.length === 0 ? (
          <p>You haven't placed any orders yet.</p>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order.id}
                className="border rounded-lg p-5"
              >
                <div className="flex justify-between mb-4">
                  <div>
                    <h2 className="font-semibold">
                      Order #{order.id}
                    </h2>

                    <p className="text-sm text-gray-500">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <p className="font-semibold">
                    ₹{order.grandTotal}
                  </p>
                </div>

                <p className="mb-3">
                  Status: {order.status}
                </p>

                <div className="mb-4">
                  <h3 className="font-medium mb-2">
                    Delivery Address
                  </h3>

                  <p>{order.orderedAddress?.fullName}</p>
                  <p>
                    {order.orderedAddress?.addressLine1}
                  </p>

                  {order.orderedAddress?.addressLine2 && (
                    <p>
                      {order.orderedAddress.addressLine2}
                    </p>
                  )}

                  <p>
                    {order.orderedAddress?.city},{" "}
                    {order.orderedAddress?.state} -{" "}
                    {order.orderedAddress?.pincode}
                  </p>

                  <p>
                    Phone:{" "}
                    {order.orderedAddress?.phoneNumber}
                  </p>
                </div>

                <div>
                  <h3 className="font-medium mb-2">
                    Items
                  </h3>

                  <div className="space-y-2">
                    {order.orderedItems?.map((item) => (
                      <div
                        key={`${order.id}-${item.productId}-${item.name}`}
                        className="flex justify-between border-t pt-2"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>

                        <span>
                          ₹{item.totalCost}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Orders;