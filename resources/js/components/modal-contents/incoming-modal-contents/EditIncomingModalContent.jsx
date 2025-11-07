import React, { useState, useImperativeHandle, forwardRef, useRef, useEffect } from "react";
import Swal from "sweetalert2";
import Input from "../../../components/Input";
import Button from "../../../components/Buttons";
import { Plus, Upload, Trash2 } from "lucide-react";
import { updateIncomingTransaction } from "../../../services/incomingTransaction"; // <-- new

const EditIncomingModalContent = forwardRef(function EditIncomingModalContent(
  { initialData = {}, items = [], onSave, onClose },
  ref
) {
  const allowChangeItem = false;
  const MAX_FILES = 5;
  const MAX_FILE_MB = 8;

  const toLocalDateTimeString = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  };

  const [form, setForm] = useState({
    id: initialData.id ?? null,
    in_code: initialData.in_code ?? initialData.id ?? "",
    dateLocal: initialData.date ? toLocalDateTimeString(initialData.date) : toLocalDateTimeString(new Date().toISOString()),
    itemSku: initialData.itemSku ?? (items[0]?.sku ?? ""),
    supplier: initialData.supplier ?? "",
    in_quantity: initialData.in_quantity ?? initialData.quantity ?? 1,
    note: initialData.notes ?? "",
  });

  // attachments: each item either:
  // - existing attachment from server: { id: <db id>, name, size, url, original: true }
  // - new file: { id: customId, file: File, name, size, url, original: false }
  const [attachments, setAttachments] = useState([]);
  // track ids of original attachments that should be removed on update
  const [removeAttachmentIds, setRemoveAttachmentIds] = useState([]);
  const fileInputRef = useRef(null);
  const replaceInputRefs = useRef({});

  useEffect(() => {
    setForm({
      id: initialData.id ?? null,
      in_code: initialData.in_code ?? initialData.id ?? "",
      dateLocal: initialData.date ? toLocalDateTimeString(initialData.date) : toLocalDateTimeString(new Date().toISOString()),
      itemSku: initialData.itemSku ?? (items[0]?.sku ?? ""),
      supplier: initialData.supplier ?? "",
      in_quantity: initialData.in_quantity ?? initialData.quantity ?? 1,
      note: initialData.notes ?? "",
    });

    const initAtt = Array.isArray(initialData.attachments) ? initialData.attachments : [];
    const norm = initAtt.map((a, i) => {
      // expected attachment from server has id, file_name, file_path, size, uploaded_at
      const name = a.file_name ?? a.name ?? (a.url ? a.url.split("/").pop() : `file-${i}`);
      const size = a.size ?? null;
      const url = a.url ?? (a.file_path ? `/storage/${a.file_path}` : "");
      return {
        id: `orig-${a.id}`,
        originalId: a.id, // DB id
        name,
        size,
        url,
        original: true,
      };
    });

    setAttachments(norm);
    setRemoveAttachmentIds([]);
    replaceInputRefs.current = {};
  }, [initialData, items]);

  useImperativeHandle(ref, () => ({ submit: handleSubmit }), [form, attachments, removeAttachmentIds]);

  function handleChange(e) {
    const { name, value, type } = e.target;
    setForm((s) => ({ ...s, [name]: type === "number" ? Number(value) : value }));
  }

  const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  function handleAddFiles(files = []) {
    if (!Array.isArray(files) || files.length === 0) return;
    const allowedRemaining = MAX_FILES - attachments.length;
    if (allowedRemaining <= 0) {
      Swal.fire({ icon: "error", title: "Upload limit", text: `Maximum ${MAX_FILES} images allowed.`, confirmButtonColor: "#dc2626" });
      return;
    }
    const filesToAdd = files.slice(0, allowedRemaining);
    const next = filesToAdd.map(f => {
      const id = makeId();
      return { id, file: f, name: f.name, size: f.size, url: URL.createObjectURL(f), original: false };
    });
    setAttachments(prev => [...prev, ...next]);
  }

  // when replacing an existing attachment: mark original for removal and append new file
  function handleReplace(originalIdKey, files = []) {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (!f) return;
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      Swal.fire({ icon: "error", title: "File too large", text: `${f.name} exceeds ${MAX_FILE_MB} MB`, confirmButtonColor: "#dc2626" });
      return;
    }

    setAttachments(prev => {
      // find index of attachment with id === originalIdKey
      const idx = prev.findIndex(a => a.id === originalIdKey);
      const newItem = { id: makeId(), file: f, name: f.name, size: f.size, url: URL.createObjectURL(f), original: false };
      if (idx === -1) {
        return [...prev, newItem];
      }
      const orig = prev[idx];
      // if original from server, schedule to remove originalId
      if (orig.original && orig.originalId) {
        setRemoveAttachmentIds(r => Array.from(new Set([...r, orig.originalId])));
      }
      // replace that entry with new file entry
      const copy = [...prev];
      // revoke orig url if it was objectURL
      try { if (copy[idx].file) URL.revokeObjectURL(copy[idx].url); } catch (e) {}
      copy[idx] = newItem;
      return copy;
    });
  }

  function removeAttachmentLocal(id) {
    setAttachments(prev => {
      const found = prev.find(a => a.id === id);
      if (!found) return prev.filter(a => a.id !== id);
      // if it was original (server) mark for removal
      if (found.original && found.originalId) {
        setRemoveAttachmentIds(r => Array.from(new Set([...r, found.originalId])));
      }
      // revoke URL if it was objectURL
      try { if (found.file && found.url) URL.revokeObjectURL(found.url); } catch (e) {}
      return prev.filter(a => a.id !== id);
    });
  }

  useEffect(() => {
    return () => {
      attachments.forEach(a => { try { if (a.file && a.url) URL.revokeObjectURL(a.url); } catch (e) {} });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function validate() {
    if (!form.supplier || !form.supplier.trim()) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Supplier is required.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.dateLocal) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Date & Time is required.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.in_quantity || Number(form.in_quantity) <= 0) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Quantity must be greater than zero.", confirmButtonColor: "#dc2626" });
      return false;
    }
    return true;
  }

  async function handleSubmit(e) {
    if (e?.preventDefault) e.preventDefault();
    const ok = await validate();
    if (!ok) return false;

    // prepare data for API:
    // newFiles are attachments with original=false and having .file
    // remove_attachment_ids tracked array
    const isoDate = new Date(form.dateLocal).toISOString();
    const newFiles = attachments.filter(a => a.original === false && a.file).map(a => a.file);

    // call update service
    try {
        const payload = {
            code: form.in_code,
            date: isoDate,
            // jika tidak mengizinkan ganti item, gunakan item_id dari initialData
            item_id: allowChangeItem
                ? (items.find(it => it.sku === form.itemSku)?.id ?? null)
                : (initialData.item_id ?? initialData.item?.id ?? null),
            quantity: Number(form.in_quantity),
            supplier: form.supplier.trim(),
            notes: form.note.trim(),
            newFiles,
            remove_attachment_ids: removeAttachmentIds,
        };


      // include item_id only if allowed to change
      if (allowChangeItem) {
        const item = items.find(it => it.sku === form.itemSku);
        if (item) payload.item_id = item.id;
      }

      const res = await updateIncomingTransaction(form.id, {
        code: payload.code,
        date: payload.date,
        item_id: payload.item_id,
        quantity: payload.quantity,
        supplier: payload.supplier,
        notes: payload.notes,
        newFiles: payload.newFiles,
        remove_attachment_ids: payload.remove_attachment_ids,
      });

      const tx = res.data ?? res;
      // normalize response similar to creation flow
      const normalized = {
        ...tx,
        id: tx.id,
        code: tx.in_code ?? tx.code ?? (form.in_code || ""),
        quantity: tx.in_quantity ?? tx.quantity ?? Number(form.in_quantity),
        date: tx.date ?? isoDate,
        itemSku: tx.item?.sku ?? form.itemSku ?? "",
        itemName: tx.item?.item_name ?? tx.item?.name ?? "",
        createdById: tx.created_by ?? (tx.creator?.id ?? null),
        createdByName: tx.creator?.name ?? (tx.created_by_name ?? null),
        attachments: (tx.attachments || []).map(a => ({ ...a, url: a.url })),
      };

      onSave?.(normalized);

      await Swal.fire({ icon: "success", title: "Updated", text: `Transaksi ${normalized.code} berhasil diperbarui.`, timer: 1400, showConfirmButton: false });
      return true;
    } catch (err) {
      console.error("updateIncomingTransaction error:", err);
      const msg = err?.response?.data?.message || (err?.response?.data?.errors ? Object.values(err.response.data.errors).flat().join(" ") : "Failed to update transaction.");
      await Swal.fire({ icon: "error", title: "Failed", text: msg });
      return false;
    }
  }

  const onAddClick = () => fileInputRef.current?.click();

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-3">
              <div>
                <Input label="Transaction Code" name="in_code" id="in_code" value={form.in_code} readOnly disabled />
              </div>

              <div>
                <Input
                  label="Item"
                  name="itemSku"
                  id="itemSku"
                  type="select"
                  value={form.itemSku}
                  onChange={handleChange}
                  disabled={!allowChangeItem}
                  options={[{ value: "", label: "-- Select item --" }, ...items.map(it => ({ value: it.sku, label: `${it.sku} — ${it.name}` }))]}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Input label="Date & Time" name="dateLocal" id="dateLocal" type="datetime-local" value={form.dateLocal} onChange={handleChange} />
              </div>
              <div>
                <Input label="Supplier" name="supplier" id="supplier" value={form.supplier} onChange={handleChange} placeholder="Supplier name" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_4fr] gap-2">
            <div>
              <Input label="Quantity" name="in_quantity" id="in_quantity" type="number" value={form.in_quantity} onChange={handleChange} />
            </div>
            <div>
              <Input label="Note" name="note" id="note" value={form.note} onChange={handleChange} placeholder="Optional note" />
            </div>
          </div>

          <div>
            <label className="text-sm text-[var(--color-text)] mb-2 block">Attachment</label>

            <div className="mb-3 flex gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => { handleAddFiles(Array.from(e.target.files || [])); e.target.value = null; }}
              />
              <Button icon={<Plus />} onClick={onAddClick} variant="primary" size="md">Add Image</Button>

              <div className="text-xs text-gray-500 self-center">You can upload up to {MAX_FILES} images. Click the upload icon next to an image to replace it.</div>
            </div>

            <div className="flex gap-8 overflow-x-auto py-2">
              {attachments.length === 0 ? (
                <div className="text-sm text-gray-500">No attachments</div>
              ) : (
                attachments.map((a) => (
                  <div key={a.id} className="flex-shrink-0 w-auto">
                    <div className="flex items-start gap-2">
                      <div className="rounded-lg bg-gray-100 p-3 h-40 w-40 flex items-center justify-center">
                        <img src={a.url} alt={a.name} className="max-h-full max-w-full object-contain" onError={(e) => { e.currentTarget.src = '/images/placeholder.png'; }} />
                      </div>

                      <div className="flex flex-col gap-2 mt-1">
                        <input
                          ref={(el) => { replaceInputRefs.current[a.id] = el; }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => { handleReplace(a.id, Array.from(e.target.files || [])); e.target.value = null; }}
                        />
                        <Button icon={<Upload />} iconOnly ariaLabel={`Replace ${a.name}`} variant="info" size="sm" onClick={() => replaceInputRefs.current[a.id]?.click?.()} className="shadow" />
                        <Button icon={<Trash2 />} iconOnly ariaLabel={`Delete ${a.name}`} variant="danger" size="sm" onClick={() => removeAttachmentLocal(a.id)} className="shadow" />
                      </div>
                    </div>
                    <div className="text-xs text-center mt-2 truncate w-40">{a.name}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});

export default EditIncomingModalContent;
