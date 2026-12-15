// The static application shell must render even when the API is unavailable.
// Individual API-backed screens own their loading and retry behavior.
const WakeUpScreen = ({ children }) => children;

export default WakeUpScreen;
