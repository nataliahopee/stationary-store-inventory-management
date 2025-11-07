import React, {
  useState,
  useImperativeHandle,
  forwardRef,
  useRef,
  useEffect,
} from "react";
import Swal from "sweetalert2";
import Input from "../../../components/Input";
import Button from "../../../components/Buttons";
import { CloudUpload, Plus, Trash2 } from "lucide-react";

import { createIncomingTransaction } from "../../../services/incomingTransaction";
import api from "../../../services/api";
import { fetchAllItems } from "../../../services/item";

const AddIncomingModalContent = forwardRef(function AddIncomingModalContent(
  { items = [], currentUser = null, onSave, onClose },
  ref
) {
  // limits
  const MAX_FILES = 5;
  const MAX_FILE_MB = 8;

  // generate code from a transactionDate (ISO or Date string). If invalid -> fall back to current year.
  const genCode = (transactionDate) => {
    const ts = Date.now();
    const short = String(ts).slice(-6);

    let d = null;
    try {
      d = transactionDate ? new Date(transactionDate) : new Date();
    } catch {
      d = new Date();
    }
    const year = Number.isFinite(d?.getFullYear?.()) ? d.getFullYear() : new Date().getFullYear();

    return `IN-${year}-${short}`;
  };

  function defaultDateLocal() {
    const d = new Date();
    const roundedMinutes = Math.floor(d.getMinutes() / 5) * 5;
    d.setMinutes(roundedMinutes);
    d.setSeconds(0);
    d.setMilliseconds(0);

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");

    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }

  // init form: code is generated from default dateLocal to avoid calling genCode(undefined)
  const initialDateLocal = defaultDateLocal();
  const [form, setForm] = useState({
    code: genCode(initialDateLocal),
    dateLocal: initialDateLocal,
    itemId: "",
    supplier: "",
    quantity: 1,
    note: "",
  });

  const [attachments, setAttachments] = useState([]);
  const [localItems, setLocalItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);
  const dropRef = useRef(null);

  // normalize items prop -> use as fallback; if prop empty, fetch full list via fetchAllItems
  useEffect(() => {
    if (Array.isArray(items) && items.length > 0) {
      const fallback = items.map((it) => ({
        id: it.id,
        sku: it.sku ?? it.item_code ?? it.itemCode ?? "",
        name: it.name ?? it.item_name ?? it.itemName ?? "",
      }));
      setLocalItems(fallback);
      setForm((s) => ({ ...s, itemId: s.itemId || (fallback[0]?.id ?? "") }));
      return;
    }

    // fallback: fetch all pages from server reliably
    (async function () {
      setLoadingItems(true);
      try {
        const arr = await fetchAllItems({ perPage: 500 });
        const normalized = arr.map((it) => ({
          id: it.id,
          sku: it.sku ?? it.item_code ?? it.itemCode ?? String(it.id ?? ""),
          name: it.name ?? it.item_name ?? it.itemName ?? `Item ${it.id ?? ""}`,
        }));
        setLocalItems(normalized);
        console.log("[AddIncomingModal] localItems count:", normalized.length);
        setForm((s) => ({ ...s, itemId: s.itemId || (normalized[0]?.id ?? "") }));
      } catch (err) {
        console.error("Failed to fetch items (modal):", err);
      } finally {
        setLoadingItems(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  async function fetchItems() {
    setLoadingItems(true);
    try {
      // minta banyak item supaya dropdown menampilkan seluruh daftar (hindari default pagination 10)
      const res = await api.get("/items", { params: { per_page: 1000 } });
      const data = res.data;
      // controller mungkin mengembalikan array atau paginator { data: [...], meta: ... }
      const arr = Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : [];
      const normalized = arr.map((it) => ({
        id: it.id,
        sku: it.sku ?? it.item_code ?? it.itemCode ?? String(it.id ?? ''),
        name: it.name ?? it.item_name ?? it.itemName ?? `Item ${it.id ?? ''}`,
      }));
      setLocalItems(normalized);
      // pastikan default selection ada bila belum ada
      setForm((s) => ({ ...s, itemId: s.itemId || (normalized[0]?.id ?? "") }));
    } catch (err) {
      console.error("Failed to fetch items:", err);
      await Swal.fire({
        icon: "warning",
        title: "Warning",
        text: "Gagal mengambil daftar item dari server. Pastikan Anda sudah login dan endpoint /api/items tersedia.",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setLoadingItems(false);
    }
  }

  // ensure default itemId when items loaded
  useEffect(() => {
    if ((!form.itemId || form.itemId === "") && localItems.length) {
      setForm((s) => ({ ...s, itemId: localItems[0].id }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localItems]);

  const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  useImperativeHandle(
    ref,
    () => ({
      submit: handleSubmit,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form, attachments, localItems]
  );

  function handleChange(e) {
    const { name, value, type } = e.target;

    // if user changes dateLocal, regenerate code based on that date
    if (name === "dateLocal") {
      setForm((s) => ({ ...s, [name]: value, code: genCode(value) }));
      return;
    }

    setForm((s) => ({ ...s, [name]: type === "number" ? Number(value) : value }));
  }

  // file handlers
  function handleFiles(files = []) {
    if (!Array.isArray(files) || files.length === 0) return;
    const existingKey = new Set(attachments.map((a) => `${a.name}::${a.size}`));
    const uniqueFiles = files.filter((f) => {
      const key = `${f.name}::${f.size}`;
      if (existingKey.has(key)) return false;
      existingKey.add(key);
      return true;
    });
    if (uniqueFiles.length === 0) return;

    const allowedRemaining = MAX_FILES - attachments.length;
    if (allowedRemaining <= 0) {
      Swal.fire({ icon: "error", title: "Upload limit", text: `Maximum ${MAX_FILES} images allowed.`, confirmButtonColor: "#dc2626" });
      return;
    }

    const filesToAdd = uniqueFiles.slice(0, allowedRemaining);
    const nextAttachments = [];

    for (const f of filesToAdd) {
      if (!f) continue;
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        Swal.fire({ icon: "error", title: "File too large", text: `${f.name} exceeds ${MAX_FILE_MB} MB`, confirmButtonColor: "#dc2626" });
        continue;
      }
      const id = makeId();
      const url = URL.createObjectURL(f);
      nextAttachments.push({ id, file: f, name: f.name, size: f.size, url });
    }

    if (nextAttachments.length > 0) setAttachments((prev) => [...prev, ...nextAttachments]);
  }

  function removeAttachment(id) {
    setAttachments((prev) => {
      const toRemove = prev.find((a) => a.id === id);
      if (toRemove && toRemove.url) {
        try {
          URL.revokeObjectURL(toRemove.url);
        } catch (e) {}
      }
      return prev.filter((a) => a.id !== id);
    });
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    handleFiles(Array.from(e.dataTransfer.files || []));
  }

  useEffect(() => {
    return () => {
      attachments.forEach((a) => {
        try {
          if (a.url) URL.revokeObjectURL(a.url);
        } catch (e) {}
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function validate() {
    if (!form.itemId) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Please choose an item.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.supplier.trim()) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Supplier is required.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.quantity || Number(form.quantity) <= 0) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Quantity must be greater than zero.", confirmButtonColor: "#dc2626" });
      return false;
    }
    if (!form.dateLocal) {
      await Swal.fire({ icon: "error", title: "Validation Error", text: "Please select date and time.", confirmButtonColor: "#dc2626" });
      return false;
    }
    return true;
  }

  async function handleSubmit(e) {
    if (e?.preventDefault) e.preventDefault();
    if (submitting) return false;
    const ok = await validate();
    if (!ok) return false;

    setSubmitting(true);
    try {
      const isoDate = new Date(form.dateLocal).toISOString();

      const chosen = localItems.find((it) => String(it.id) === String(form.itemId));
      if (!chosen) {
        await Swal.fire({ icon: "error", title: "Error", text: "Selected item not found." });
        setSubmitting(false);
        return false;
      }

      // regenerate code from selected date to ensure consistency
      const codeToSend = genCode(isoDate);

      const payload = {
        code: codeToSend,
        date: isoDate,
        item_id: Number(form.itemId),
        quantity: Number(form.quantity),
        supplier: form.supplier.trim(),
        notes: form.note.trim(),
        attachments: attachments.map((a) => a.file),
      };

      console.debug("[AddIncoming] payload before send", payload);

      const res = await createIncomingTransaction(payload);
      const body = res;
      const tx = body?.data ?? body;

      const normalized = {
        ...tx,
        id: tx.id,
        code: tx.in_code ?? tx.code ?? codeToSend,
        quantity: tx.in_quantity ?? tx.quantity ?? payload.quantity,
        date: tx.date ?? tx.created_at ?? isoDate,
        itemSku: tx.item?.sku ?? chosen.sku ?? "",
        itemName: tx.item?.item_name ?? tx.item?.name ?? chosen.name ?? "",
        createdById: tx.created_by ?? (tx.creator?.id ?? currentUser?.id ?? null),
        createdByName: tx.creator?.name ?? tx.created_by_name ?? currentUser?.name ?? "",
        attachments: (tx.attachments || []).map((a) => ({ ...a, url: a.url ?? (a.file_path ? `/storage/${a.file_path}` : "") })),
      };

      onSave?.(normalized);

      await Swal.fire({ icon: "success", title: "Added", text: `Incoming transaction ${normalized.code} added.`, timer: 1400, showConfirmButton: false });
      return true;
    } catch (err) {
      console.error("createIncomingTransaction error:", err);
      const msg = err?.response?.data?.message || (err?.response?.data?.errors ? Object.values(err.response.data.errors).flat().join(" ") : "Failed to save transaction.");
      await Swal.fire({ icon: "error", title: "Failed", text: msg });
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-3">
              <div>
                <Input label="Transaction Code" name="code" id="code" value={form.code} readOnly disabled />
              </div>

              <div>
                <Input
                  label="Item"
                  name="itemId"
                  id="itemId"
                  type="select"
                  value={form.itemId}
                  onChange={handleChange}
                  options={[
                    { value: "", label: loadingItems ? "-- Loading items... --" : "-- Select item --" },
                    ...localItems.map((it) => ({ value: it.id, label: `${it.sku ?? it.id} — ${it.name}` })),
                  ]}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Input label="Date & Time" name="dateLocal" type="datetime-local" value={form.dateLocal} onChange={handleChange} />
              </div>
              <div>
                <Input label="Supplier" name="supplier" id="supplier" value={form.supplier} onChange={handleChange} placeholder="Supplier name" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_4fr] gap-2">
            <div>
              <Input label="Quantity" name="quantity" id="quantity" type="number" value={form.quantity} onChange={handleChange} />
            </div>
            <div>
              <Input label="Note" name="note" id="note" value={form.note} onChange={handleChange} placeholder="Optional note" />
            </div>
          </div>

          {/* attachments */}
          <div>
            <label className="text-sm text-[var(--color-text)]">Attachments (photos)</label>
            <div className="mt-2 grid grid-cols-1 md:grid-cols-[2fr_3fr] gap-4 items-start">
              <div>
                <div ref={dropRef} onDragOver={handleDragOver} onDrop={handleDrop} className="p-8 border-2 border-dashed rounded flex flex-col items-center justify-center text-center bg-gray-50">
                  <CloudUpload className="text-gray-400 w-12 h-12" />
                  <div className="mb-2 text-gray-500 text-sm font-semibold">
                    Drag &amp; drop your files here,
                    <p className="font-light text-xs">or click upload button</p>
                  </div>

                  <div className="flex gap-2">
                    <input ref={fileInputRef} onChange={(e) => { handleFiles(Array.from(e.target.files || [])); e.target.value = null; }} type="file" accept="image/*" multiple className="hidden" />
                  </div>
                </div>
                <div className="text-xs text-red-600 mt-2">Maximum upload {MAX_FILES} images</div>
              </div>

              <div className="space-y-3">
                <div>
                  <Button icon={<Plus />} onClick={() => fileInputRef.current?.click()} variant="info" size="md">Upload image</Button>
                </div>

                <div className="text-sm font-semibold text-gray-500 mb-2">Uploaded Files</div>

                {attachments.length === 0 ? (
                  <div className="text-xs text-gray-400">No files uploaded yet</div>
                ) : (
                  <ul className="space-y-3">
                    {attachments.map((a) => (
                      <li key={a.id} className="flex items-center gap-3">
                        <img src={a.url} alt={a.name} className="w-16 h-12 object-cover rounded border" />
                        <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{a.name}</div></div>
                        <div className="flex-shrink-0 space-x-2 flex items-center">
                          <Button iconOnly ariaLabel={`Remove ${a.name}`} icon={<Trash2 />} variant="danger" size="sm" onClick={() => removeAttachment(a.id)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});

export default AddIncomingModalContent;
