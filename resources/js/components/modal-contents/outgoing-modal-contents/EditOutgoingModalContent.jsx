import React, { useState, useImperativeHandle, forwardRef, useRef, useEffect } from "react";
import Swal from "sweetalert2";
import Input from "../../../components/Input";
import Button from "../../../components/Buttons";
import { Plus, Upload, Trash2 } from "lucide-react";

/**
 * EditOutgoingModalContent
 * Props:
 * - initialData: transaction object (includes attachments[])
 * - items: array of items (with sku, name, id)
 * - onSave: optional callback (we return payload via submit())
 * Exposes:
 * - submit() : returns payload or false
 *
 * Payload shape returned:
 * {
 *  id, code, date, itemSku, quantity, notes,
 *  attachmentsRemoved: [dbId,...],
 *  attachmentsNew: [File,...]
 * }
 */

const EditOutgoingModalContent = forwardRef(function EditOutgoingModalContent(
  { initialData = {}, items = [], onSave, onClose },
  ref
) {
  const allowChangeItem = false; // set true if want to allow changing item in edit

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

  // form fields
  const [form, setForm] = useState({
    id: initialData.id ?? null,
    code: initialData.code ?? initialData.out_code ?? initialData.id ?? "",
    dateLocal: initialData.date ? toLocalDateTimeString(initialData.date) : toLocalDateTimeString(new Date().toISOString()),
    itemSku: initialData.itemSku ?? (items[0]?.sku ?? ""),
    quantity: initialData.quantity ?? initialData.out_quantity ?? 1,
    note: initialData.notes ?? "",
  });

  // attachments state (mix of existing DB attachments and new files)
  // each entry: { id (client id), name, size, url, fromDb: bool, dbId: optional, file?: File }
  const [attachments, setAttachments] = useState([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState([]); // db ids to remove
  const [attachmentsNewFiles, setAttachmentsNewFiles] = useState([]); // File[]

  const fileInputRef = useRef(null);
  const replaceInputRefs = useRef({});

  // initialize attachments when initialData changes
  useEffect(() => {
    setForm({
      id: initialData.id ?? null,
      code: initialData.code ?? initialData.out_code ?? initialData.id ?? "",
      dateLocal: initialData.date ? toLocalDateTimeString(initialData.date) : toLocalDateTimeString(new Date().toISOString()),
      itemSku: initialData.itemSku ?? (items[0]?.sku ?? ""),
      quantity: initialData.quantity ?? initialData.out_quantity ?? 1,
      note: initialData.notes ?? "",
    });

    const initAtt = Array.isArray(initialData.attachments) ? initialData.attachments : [];
    const norm = initAtt.map((a, i) => {
      const clientId = a.id ? `db-${a.id}` : `t-${i}-${Date.now()}`;
      return {
        id: clientId,
        name: a.file_name ?? a.name ?? a.filename ?? `file-${i}`,
        size: a.size ?? null,
        url: a.url ?? (a.file_path ? `/storage/${a.file_path}` : (a.path ? `/storage/${a.path}` : '')),
        fromDb: !!a.id,
        dbId: a.id ?? null,
        file: null,
      };
    });
    setAttachments(norm);
    setRemovedAttachmentIds([]);
    setAttachmentsNewFiles([]);
    replaceInputRefs.current = {};
  }, [initialData, items]);

  // helpers
  const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  function handleChange(e) {
    const { name, value, type } = e.target;
    setForm((s) => ({ ...s, [name]: type === "number" ? Number(value) : value }));
  }

  // add new files (global add)
  function handleAddFiles(files = []) {
    if (!files || files.length === 0) return;
    const allowedRemaining = MAX_FILES - attachments.length;
    if (allowedRemaining <= 0) {
      Swal.fire({ icon: "error", title: "Upload limit", text: `Maximum ${MAX_FILES} images allowed.`, confirmButtonColor: "#dc2626" });
      return;
    }

    const filesToAdd = Array.from(files).slice(0, allowedRemaining);
    const next = filesToAdd.map((f) => {
      const id = `new-${makeId()}`;
      const url = URL.createObjectURL(f);
      return { id, name: f.name, size: f.size, url, fromDb: false, dbId: null, file: f };
    });

    setAttachments((prev) => [...prev, ...next]);
    setAttachmentsNewFiles((prev) => [...prev, ...next.map(n => n.file)]);
  }

  // replace attachment by client entry id (if it was from db => mark dbId for removal)
  function handleReplace(entryId, files = []) {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (!f) return;
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      Swal.fire({ icon: "error", title: "File too large", text: `${f.name} exceeds ${MAX_FILE_MB} MB`, confirmButtonColor: "#dc2626" });
      return;
    }

    setAttachments(prev => {
      return prev.map(a => {
        if (a.id !== entryId) return a;

        // if original was from DB, mark its dbId for removal
        if (a.fromDb && a.dbId) {
          setRemovedAttachmentIds(r => Array.from(new Set([...r, a.dbId])));
        } else if (a.file) {
          // removing a previously added new file: remove it from attachmentsNewFiles later (we'll push new)
          setAttachmentsNewFiles(prevFiles => prevFiles.filter(fobj => fobj !== a.file));
        }

        // create new entry
        const newId = `new-${makeId()}`;
        const url = URL.createObjectURL(f);
        // register new file to attachmentsNewFiles
        setAttachmentsNewFiles(prevFiles => [...prevFiles, f]);

        return { id: newId, name: f.name, size: f.size, url, fromDb: false, dbId: null, file: f };
      });
    });
  }

  // remove an attachment entry (if fromDb -> mark dbId for removal; if new file -> remove from attachmentsNewFiles)
  function handleRemoveAttachment(entryId) {
    setAttachments(prev => {
      const entry = prev.find(p => p.id === entryId);
      if (entry) {
        if (entry.fromDb && entry.dbId) {
          setRemovedAttachmentIds(prev => Array.from(new Set([...prev, entry.dbId])));
        } else if (entry.file) {
          // remove file object from attachmentsNewFiles
          setAttachmentsNewFiles(prevFiles => prevFiles.filter(f => f !== entry.file));
        }
      }
      return prev.filter(p => p.id !== entryId);
    });
  }

  // cleanup object URLs when component unmounts
  useEffect(() => {
    return () => {
      attachments.forEach(a => {
        try { if (a.url && a.file) URL.revokeObjectURL(a.url); } catch (e) {}
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // validation
  async function validate() {
    if (!form.dateLocal) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Date & Time is required.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.quantity || Number(form.quantity) <= 0) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Quantity must be greater than zero.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.itemSku) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Please select an item.", confirmButtonColor: "#dc2626" });
      return false;
    }
    return true;
  }

  // expose submit for parent
  useImperativeHandle(ref, () => ({
    submit: async () => {
      const ok = await validate();
      if (!ok) return false;

      const isoDate = new Date(form.dateLocal).toISOString();

      const payload = {
        id: form.id,
        code: form.code,
        date: isoDate,
        itemSku: form.itemSku,
        quantity: Number(form.quantity),
        notes: form.note?.trim(),
        attachmentsRemoved: removedAttachmentIds, // db ids
        attachmentsNew: attachmentsNewFiles, // File[]
      };

      return payload;
    }
  }), [form, attachments, removedAttachmentIds, attachmentsNewFiles]);

  // helper when pressing Add Image
  const onAddClick = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); }}>
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-3">
              <div>
                <Input label="Transaction Code" name="code" id="code" value={form.code} readOnly disabled />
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
                  options={[{ value: "", label: "-- Select item --" }, ...items.map(it => ({ value: it.sku ?? it.id, label: `${it.sku ?? it.id} — ${it.name}` }))]}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Input label="Date & Time" name="dateLocal" id="dateLocal" type="datetime-local" value={form.dateLocal} onChange={handleChange} />
              </div>
              <div>
                <Input label="Quantity" name="quantity" id="quantity" type="number" value={form.quantity} onChange={handleChange} />
              </div>
            </div>
          </div>

          <div>
            <Input label="Note" name="note" id="note" value={form.note} onChange={handleChange} placeholder="Optional note" />
          </div>

          {/* Attachments */}
          <div>
            <label className="text-sm text-[var(--color-text)] mb-2 block">Attachment</label>

            <div className="mb-3 flex gap-3 items-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddFiles(Array.from(e.target.files || []));
                  e.target.value = null;
                }}
              />
              <Button icon={<Plus />} onClick={onAddClick} variant="primary" size="md">Add Image</Button>
              <div className="text-xs text-gray-500">You can upload up to {MAX_FILES} images. Replace/Delete existing images as needed.</div>
            </div>

            <div className="flex gap-8 overflow-x-auto py-2">
              {attachments.length === 0 ? (
                <div className="text-sm text-gray-500">No attachments</div>
              ) : (
                attachments.map((a) => (
                  <div key={a.id} className="flex-shrink-0 w-auto">
                    <div className="flex items-start gap-2">
                      <div className="rounded-lg bg-gray-100 p-3 h-40 w-40 flex items-center justify-center">
                        <img
                          src={a.url || '/images/placeholder.png'}
                          alt={a.name}
                          className="max-h-full max-w-full object-contain"
                          onError={(e) => { e.currentTarget.src = '/images/placeholder.png'; }}
                        />
                      </div>

                      <div className="flex flex-col gap-2 mt-1">
                        <input
                          ref={(el) => { replaceInputRefs.current[a.id] = el; }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            handleReplace(a.id, Array.from(e.target.files || []));
                            e.target.value = null;
                          }}
                        />
                        <div className="flex items-center gap-2">
                          <Button icon={<Upload />} iconOnly ariaLabel={`Replace ${a.name}`} variant="info" size="sm" onClick={() => replaceInputRefs.current[a.id]?.click?.()} className="shadow" />
                          <Button icon={<Trash2 />} iconOnly ariaLabel={`Delete ${a.name}`} variant="danger" size="sm" onClick={() => handleRemoveAttachment(a.id)} className="shadow" />
                        </div>
                        <div className="text-xs text-center mt-2 truncate w-40">{a.name}</div>
                        <div className="text-xs text-gray-500 text-center w-40">{a.fromDb ? "Saved" : "New"}</div>
                      </div>
                    </div>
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

export default EditOutgoingModalContent;
