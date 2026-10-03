let razorpayLoadPromise = null;

const loadRazorpayScript = () => {
  // Already loaded
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  // Already loading — return the same promise
  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve) => {
    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => {
      razorpayLoadPromise = null;
      resolve(true);
    };

    script.onerror = () => {
      razorpayLoadPromise = null;
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
};

export default loadRazorpayScript;