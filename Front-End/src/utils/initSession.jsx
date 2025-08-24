// ✅ Function to retrieve or generate a session ID
export const  getSessionId = () => {
    let sessionId = sessionStorage.getItem("sessionId"); // Get session ID from sessionStorage
  
    if (!sessionId) {
      sessionId = generateSessionId(); // Generate a new session ID
      sessionStorage.setItem("sessionId", sessionId); // Store in sessionStorage
    }
  
    return sessionId;
  };
  
  // ✅ Function to generate a unique session ID
  const generateSessionId = () => {
    return "xxxx-xxxx-xxxx-xxxx".replace(/[x]/g, () =>
      Math.floor(Math.random() * 16).toString(16)
    );
  };