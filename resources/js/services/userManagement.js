// resources/js/services/userManagement.js
import api from "./api";

/**
 * Backend routes assumed:
 * GET  /api/users/get-users          -> returns paginated result (Laravel paginate)
 * GET  /api/users/show-users/{id}
 * POST /api/users/create-users         -> create
 * PUT  /api/users/update-users/{id}
 * DELETE /api/users/delete-users/{id}
 */

// fetch paginated users
export async function fetchUsers({ page = 1, perPage = 8, q = "" } = {}) {
    const res = await api.get("/users/get-users", {
        params: { page, perPage, q },
    });
    // Laravel paginator usually returns: data, total, per_page, current_page, last_page
    // Normalize to shape Users.jsx expects
    const payload = res.data || {};
    return {
        data: payload.data ?? payload, // payload.data when using paginate, or data when custom
        total: payload.total ?? (Array.isArray(payload) ? payload.length : 0),
        per_page: payload.per_page ?? perPage,
        current_page: payload.current_page ?? page,
        last_page: payload.last_page ?? Math.max(1, Math.ceil((payload.total ?? 0)/ perPage)),
    };
}

export async function showUser(id) {
    const res = await api.get(`/users/show-users/${id}`);
    return res.data;
}

export async function createUser(payload) {
    // jika ada file upload, kirim multipart/form-data
    if (payload.photoFile) {
        const fd = new FormData();
        fd.append('name', payload.name);
        fd.append('email', payload.email);
        fd.append('phone', payload.phone ?? '');
        fd.append('role', payload.role);
        fd.append('status', payload.status);
        fd.append('active', payload.active ? 1 : 0);
        fd.append('password', payload.password);
        // avatar field name di backend kita set 'avatar'
        fd.append('avatar', payload.photoFile);

        const res = await api.post("/users/create-users", fd, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return res.data;
    }

    // fallback: tanpa file (body JSON)
    const res = await api.post("/users/create-users", {
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        role: payload.role,
        status: payload.status,
        active: payload.active ? 1 : 0,
        password: payload.password,
    });
    return res.data;
}


export async function updateUser(id, payload) {
    // jika payload adalah FormData (file upload atau delete flag), gunakan POST + _method=PUT
    if (payload instanceof FormData) {
        // pastikan _method sudah ditambahkan oleh caller; jika belum, tambahkan
        if (!payload.get('_method')) payload.append('_method', 'PUT');
        const res = await api.post(`/users/update-users/${id}`, payload, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return res.data;
    }

    // normal JSON update
    const res = await api.put(`/users/update-users/${id}`, payload);
    return res.data;
}

export async function deleteUser(id) {
    const res = await api.delete(`/users/delete-users/${id}`);
    return res.data;
}
