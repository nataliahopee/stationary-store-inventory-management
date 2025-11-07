import api from "./api"; // axios instance pointing to baseURL /api + with credentials


// fetch paginated => GET /api/items - untuk tabel items management
export async function fetchItems({ page = 1, perPage = 10, q = "", brand = "", category = "" } = {}) {
  const res = await api.get("/items", { params: { page, perPage, q, brand, category } });
  const payload = res.data || {};
  return {
    data: payload.data ?? payload,
    total: payload.total ?? (Array.isArray(payload) ? payload.length : 0),
    current_page: payload.current_page ?? page,
    last_page: payload.last_page ?? 1,
  };
}

// fetch ALL items by iterating pages (fallback if backend paginates and ignores big per_page) - untuk opsi dropdown items
export async function fetchAllItems({ perPage = 100 } = {}) {
  const all = [];
  let page = 1;
  while (true) {
    const res = await api.get("/items", { params: { page, per_page: perPage } });
    const payload = res.data ?? res;
    // payload may be either array or paginator { data: [...] }
    const chunk = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
      ? payload.data
      : [];
    all.push(...chunk);

    const lastPage = payload.last_page ?? payload.meta?.last_page ?? 1;
    // if server returned raw array (no pagination) treat it as single page
    if (Array.isArray(payload) || page >= lastPage) break;

    page += 1;
    // defensive: avoid infinite loop
    if (page > 2000) break;
  }
  return all;
}

export async function createItem(payload) {
  // payload is FormData
  const res = await api.post("/items", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function updateItem(id, payload) {
  // Use POST with _method=PUT if backend requires multipart PUT, or send PUT if server accepts multipart PUT
  // Example using POST + _method:
  if (payload instanceof FormData) {
    payload.append('_method', 'PUT');
    const res = await api.post(`/items/${id}`, payload, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  } else {
    // plain JSON update
    const res = await api.put(`/items/${id}`, payload);
    return res.data;
  }
}


// show
export async function showItem(id) {
  const res = await api.get(`/items/${id}`);
  return res.data;
}

// delete
export async function deleteItem(id) {
  const res = await api.delete(`/items/${id}`);
  return res.data;
}