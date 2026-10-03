import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loginUser } from "../redux/Actions/userActions";
import { useNavigate, Link, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import { fetchCartItems } from "../redux/Actions/cartActions";
import { clearErrors } from "../redux/slices/userSlice";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
const location = useLocation();
  const { error } = useSelector((state) => state.user);

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    dispatch(clearErrors()); // Clear global error when component mounts
  }, [dispatch]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({ ...prev, [name]: value }));

    // Clear field-specific errors as user types
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.email) errs.email = "Email is required";
    if (!formData.password) errs.password = "Password is required";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) return setErrors(errs);

    const res = await dispatch(loginUser(formData));

    if (res.meta.requestStatus === "fulfilled") {
  await dispatch(fetchCartItems());

  const destination = location.state?.from || "/";

  navigate(destination, { replace: true });
}
  };

  return (
    <Layout>
      <div className="flex justify-center items-center min-h-[calc(100vh-160px)] bg-gray-50">
        <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md">
          <h2 className="text-2xl font-bold mb-2">
            Login <span className="font-normal">or</span>{" "}
            <span className="text-pink-600 font-semibold">Sign up</span>
          </h2>
          <p className="mb-4 text-gray-600">
            Enter your email and password to proceed
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="email"
                name="email"
                placeholder="Email*"
                value={formData.email}
                onChange={handleChange}
                className="w-full px-4 py-2 border rounded-md"
              />
              {errors.email && (
                <p className="text-red-500 text-sm mt-1">{errors.email}</p>
              )}
            </div>
            <div>
              <input
                type="password"
                name="password"
                placeholder="Password*"
                value={formData.password}
                onChange={handleChange}
                className="w-full px-4 py-2 border rounded-md"
              />
              {errors.password && (
                <p className="text-red-500 text-sm mt-1">{errors.password}</p>
              )}
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              type="submit"
              className="w-full bg-pink-600 text-white py-2 rounded-md"
            >
              Continue
            </button>
          </form>
          <p className="mt-4 text-sm text-gray-600">
            New user?{" "}
            <Link to="/signup" className="text-pink-600 font-medium" onClick={() => dispatch(clearErrors())}>
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
};

export default Login;
