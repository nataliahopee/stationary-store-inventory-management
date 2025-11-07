import api from './api'; // axios instance

export async function fetchActivityLogs(params = {}) {
    // memanggil route yang benar: /api/users/activity-logs
    const res = await api.get('/users/activity-logs', { params });
    return res.data;
}
