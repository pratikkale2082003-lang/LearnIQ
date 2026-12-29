import { Navigate } from "react-router-dom";

// Reads the payload of the JWT (no verification here - the server does that on every call).
// Used only to decide which page to show.
const readToken = (token) => {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part));
  } catch {
    return null;
  }
};

function ProtectedRoute({ children, allowedRole }) {
  const token = localStorage.getItem("token");
  const payload = token ? readToken(token) : null;

  // no token / broken token / expired token -> login
  if (!payload || !payload.exp || payload.exp * 1000 <= Date.now()) {
    localStorage.clear();
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && payload.role !== allowedRole) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;