import api from './api'; // gunakan axios instance pusat

export async function fetchIncomingTransactions(params = {}) {
  const res = await api.get('/incoming-transactions', { params });
  return res.data;
}

export async function createIncomingTransaction(payload) {
  const fd = new FormData();
  // backend expects fields: in_code, date, item_id, in_quantity, supplier, notes, attachments[]
  fd.append('in_code', payload.code ?? '');
  fd.append('date', payload.date ?? '');
  // coerce item_id and in_quantity to strings for FormData
  fd.append('item_id', String(payload.item_id ?? ''));
  fd.append('in_quantity', String(payload.quantity ?? '0'));

  if (payload.supplier) fd.append('supplier', payload.supplier);
  if (payload.notes) fd.append('notes', payload.notes);
  if (Array.isArray(payload.attachments)) {
    payload.attachments.forEach((f) => fd.append('attachments[]', f));
  }

  // Debug (saat dev): log entries supaya mudah cek di console
  for (const pair of fd.entries()) {
    console.debug('[createIncomingTransaction] formdata', pair[0], pair[1]);
  }

  const res = await api.post('/incoming-transactions', fd, {
    headers: {'Content-Type': 'multipart/form-data'},
  });
  return res.data;
}

// update existing incoming transaction
export async function updateIncomingTransaction(id, { code, date, item_id, quantity, supplier, notes, newFiles = [], remove_attachment_ids = [] }) {
  const fd = new FormData();
  // method spoofing supaya Laravel menerima file + field
  fd.append('_method', 'PUT');

  if (code !== undefined) fd.append('in_code', code);
  if (date !== undefined) fd.append('date', date);
  // always append item_id (as string) to satisfy validation on backend
  if (item_id !== undefined && item_id !== null) fd.append('item_id', String(item_id));
  if (quantity !== undefined) fd.append('in_quantity', String(quantity));
  if (supplier !== undefined) fd.append('supplier', supplier ?? '');
  if (notes !== undefined) fd.append('notes', notes ?? '');

  if (Array.isArray(newFiles)) {
    newFiles.forEach(f => fd.append('attachments[]', f));
  }

  if (Array.isArray(remove_attachment_ids) && remove_attachment_ids.length) {
    remove_attachment_ids.forEach(idv => fd.append('remove_attachment_ids[]', idv));
  }

  // send as POST with _method=PUT so Laravel can parse files
  const res = await api.post(`/incoming-transactions/${id}`, fd, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return res.data;
}

export async function deleteIncomingTransaction(id) {
  // returns full response data
  const res = await api.delete(`/incoming-transactions/${id}`);
  return res.data;
}

export async function exportIncomingReport(params = {}) {
  // params may include: year, month, item_id, q, etc.
  const res = await api.get('/incoming-transactions/export-file', {
    params,
    responseType: 'blob',
    withCredentials: true, // <= penting kalau pakai sanctum cookie auth
    headers: { Accept: 'application/json' },
  });

  // attempt to extract filename from header
  const disposition = res.headers['content-disposition'] || res.headers['Content-Disposition'] || '';
  let filename = 'incoming-report.xlsx';
  const matches = /filename\*=UTF-8''(.+)$/.exec(disposition) || /filename="?([^"]+)"?/.exec(disposition);
  if (matches && matches[1]) {
    filename = decodeURIComponent(matches[1]);
  }

  const blob = new Blob([res.data], { type: res.data.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);

  return true;
}
