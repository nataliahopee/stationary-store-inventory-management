// resources/js/services/outgoingTransaction.js
import api from './api';

/**
 * Fetch outgoing transactions (server-side paginated)
 * params: { page, per_page, q, year, item_id, ... }
 */
export async function fetchOutgoingTransactions(params = {}) {
  const res = await api.get('/outgoing-transactions', { params });
  // return full response payload (controller likely returns paginate object)
  return res.data;
}

export async function fetchItems(params = {}) {
  const res = await api.get('/items', { params });
  // controller might return paginate object { data: [...], meta: {...} }
  const payload = res.data ?? res;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  // fallback: return empty array
  return [];
}

/**
 * Create outgoing transaction.
 * Accepts either:
 *  - FormData instance (already prepared)
 *  - plain object { out_code, date, item_id, out_quantity, notes, attachments: [File, ...] }
 */
export async function createOutgoingTransaction(payload) {
  let formData;

  if (payload instanceof FormData) {
    formData = payload;
  } else {
    formData = new FormData();
    if (payload.out_code !== undefined) formData.append('out_code', payload.out_code);
    if (payload.date !== undefined) formData.append('date', payload.date);
    if (payload.item_id !== undefined) formData.append('item_id', payload.item_id);
    if (payload.out_quantity !== undefined) formData.append('out_quantity', payload.out_quantity);
    if (payload.notes !== undefined) formData.append('notes', payload.notes);
    // attachments: array of File objects
    if (Array.isArray(payload.attachments)) {
      payload.attachments.forEach((f) => {
        // append as attachments[] (backend expects attachments[])
        formData.append('attachments[]', f);
      });
    }
  }

  const res = await api.post('/outgoing-transactions', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  // return actual response (controller may return created resource)
  return res.data;
}


export async function updateOutgoingTransaction(id, payloadFormData) {
  // payloadFormData should be FormData. We'll use POST + _method override to be safe for multipart
  payloadFormData.append('_method', 'PUT');
  const res = await api.post(`/outgoing-transactions/${id}`, payloadFormData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function deleteOutgoingTransaction(id) {
  const res = await api.delete(`/outgoing-transactions/${id}`);
  return res.data;
}

// return blob response
export async function exportOutgoingTransactions(params = {}) {
  const res = await api.get('/outgoing-transactions/export', {
    params,
    responseType: 'blob', // important for file download
  });
  return res; // return full axios response (headers + data blob)
}

