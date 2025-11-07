import api from './api'; // axios instance with baseURL = BACKEND + '/api'

export async function fetchCurrentUser() {
    const res = await api.get('/user'); // <-- tanpa '/api' prefix
    return res.data;
}

export async function updateProfile(payload) {
    const res = await api.put('/user', payload);
    return res.data;
}

export async function updatePassword(payload) {
    const res = await api.put('/user/password', payload);
    return res.data;
}

export async function uploadAvatar(file) {
    const fd = new FormData();
    fd.append('avatar', file);
    const res = await api.post('/user/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
}

export async function deleteAvatar() {
    const res = await api.delete('/user/avatar');
    return res.data;
}
