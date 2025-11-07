import axios from "axios";
import api, { BACKEND } from "./api";

/**
 * Ambil CSRF cookie di root: /sanctum/csrf-cookie
 * Harus dipanggil sebelum melakukan login cookie-based (Sanctum)
 */
export async function getCsrfCookie() {
  return axios.get(`${BACKEND}/sanctum/csrf-cookie`, { withCredentials: true });
}

/**
 * Login via Sanctum (cookie-based)
 * - memanggil CSRF endpoint di root
 * - kemudian POST ke /api/login menggunakan api instance (baseURL: /api)
 */
export async function loginApi(email, password) {
  await getCsrfCookie();
  const res = await api.post("/login", { email, password });
  return res.data;
}

/**
 * Fetch authenticated user (backend /api/user)
 * Export named fetchUser karena banyak file mengimpor nama ini.
 */
export async function fetchUser() {
  const res = await api.get("/user");
  return res.data;
}

/**
 * alias: fetchCurrentUser (beberapa file lain pakai nama ini)
 */
export const fetchCurrentUser = fetchUser;

/**
 * Logout
 */
export async function logoutApi() {
  const res = await api.post("/logout");
  return res.data;
}
