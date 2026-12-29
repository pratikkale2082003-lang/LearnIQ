import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8086",
  headers: { "Content-Type": "application/json" },
});

// Pratyek request sobat token pathav
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Token expire jhala (8 tas) tar login la pathav
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || "";
    const isAuthCall = url.includes("/api/auth/login") || url.includes("/api/auth/forgot-password");
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default api;