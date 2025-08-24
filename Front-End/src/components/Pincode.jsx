import { useState, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { validatePincode } from "../redux/Actions/pincodeActions.jsx";

const Pincode = ({ setShowPincode }) => {
  const dispatch = useDispatch();
  const {
    value: pincode,
    status,
    error,
  } = useSelector((state) => state.pincode);

  const [localPincode, setLocalPincode] = useState(pincode || "");
  const [changePincode, setChangePincode] = useState(!pincode); // if no pin yet, show input
  const [inputError, setInputError] = useState("");
  const cardRef = useRef();

  // Close card when pincode successfully changes
  useEffect(() => {
    if (status === "success" && localPincode === pincode) {
      setShowPincode(false);
    }
  }, [status, pincode]);

  // Close when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        setShowPincode(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleApplyPin = () => {
    if (!/^\d{6}$/.test(localPincode)) {
      setInputError("Please enter a valid 6-digit pincode");
      return;
    }
    setInputError("");
    dispatch(validatePincode(localPincode)).then(()=>setShowPincode(false));
  };

  return (
    <div className="fixed top-0 left-0 w-full h-full z-[9999] bg-black/40 flex justify-center items-center px-4">
      <div
        ref={cardRef}
        className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 flex flex-col items-center text-center relative animate-fadeInUp"
      >
        <h2 className="text-2xl font-bold text-pink-600 mb-2">Choose Your Location</h2>
        <p className="text-sm text-gray-600 mb-6 w-[90%]">
          Delivery options and speeds may vary based on your location.
        </p>

        <p className="text-base font-medium text-gray-800 mb-2">Enter Indian Pincode</p>

        {changePincode ? (
          <div className="flex flex-col w-full max-w-sm gap-2">
            <div className="flex border-2 border-pink-400 rounded overflow-hidden">
              <input
                type="text"
                value={localPincode}
                onChange={(e) => setLocalPincode(e.target.value)}
                className="w-full px-3 py-2 outline-none text-gray-700"
                maxLength="6"
                placeholder="e.g., 110001"
              />
              <button
                className="bg-pink-600 text-white px-4 py-2 font-semibold cursor-pointer"
                onClick={handleApplyPin}
              >
                {status === "loading" ? "Applying..." : "Apply"}
              </button>
            </div>
            {inputError && <p className="text-sm text-red-500">{inputError}</p>}
            {error && <p className="text-sm text-red-500">{error}</p>}
          </div>
        ) : (
          <div className="flex justify-between items-center border-2 border-pink-300 rounded px-4 py-2 w-full max-w-sm">
            <span className="text-gray-800 font-medium">{pincode}</span>
            <button
              className="text-pink-600 font-semibold cursor-pointer"
              onClick={() => setChangePincode(true)}
            >
              Change
            </button>
          </div>
        )}

        <button
          className="mt-6 px-6 py-2 bg-pink-600 cursor-pointer text-white font-semibold rounded-full hover:bg-pink-700 transition"
          onClick={() => setShowPincode(false)}
        >
          Done
        </button>
      </div>
    </div>
  );
};

export default Pincode;
