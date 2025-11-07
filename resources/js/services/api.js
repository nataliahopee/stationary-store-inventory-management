import axios from "axios";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

const api = axios.create({
    baseURL: `${BACKEND}/api`,    // semua request lewat api akan ke /api/...
    withCredentials: true,        // penting untuk Sanctum cookie
    headers: {
        Accept: "application/json",
    },
});

export { BACKEND };
export default api;
