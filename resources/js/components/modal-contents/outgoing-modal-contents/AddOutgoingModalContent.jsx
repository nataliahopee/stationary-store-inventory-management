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

import { fetchAllItems } from "../../../services/item";


const AddOutgoingModalContent = forwardRef(function AddOutgoingModalContent(
    { items = [], currentUser = null, onClose },
    ref
    ) {
    const MAX_FILES = 5;
    const MAX_FILE_MB = 8;

    /**
     * genCode(dateLocal?)
     * - Jika dateLocal diberikan (format "YYYY-MM-DDTHH:mm" atau ISO), gunakan tahun dari dateLocal
     * - Jika tidak atau invalid, fallback ke current year
     * - Suffix: gabungan timestamp slice + random 4-char untuk probabilitas unik
     */
    const genCode = (dateLocal) => {
        let year;
        try {
            if (dateLocal) {
                const d = new Date(dateLocal);
                if (!isNaN(d.getTime())) {
                    year = d.getFullYear();
                } else {
                    year = new Date().getFullYear();
                }
            } else {
                year = new Date().getFullYear();
            }
        } catch (e) {
            year = new Date().getFullYear();
        }

        const ts = Date.now(); // ms
        const short = String(ts).slice(-6); // last 6 digits of timestamp
        const rnd = Math.random().toString(36).slice(2, 6).toUpperCase(); // 4-char random
        return `OUT-${year}-${short}${rnd}`;
    };

    // get default local datetime string "YYYY-MM-DDTHH:mm"
    function defaultDateLocal() {
        const d = new Date();

        // round menit ke kelipatan 5 (opsional)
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
    
    // initialize dateLocal first, then generate code based on it
    const initialDateLocal = defaultDateLocal();

    const [form, setForm] = useState({
        code: genCode(initialDateLocal),
        dateLocal: initialDateLocal,
        itemSku: items[0]?.sku ?? "",
        quantity: 1,
        note: "",
    });

    // attachments: { id, file, name, size, url }
    const [attachments, setAttachments] = useState([]);
    const fileInputRef = useRef(null);
    const dropRef = useRef(null);
    const [localItems, setLocalItems] = useState([]); // items used by this modal
    const [loadingItems, setLoadingItems] = useState(false);

    useEffect(() => {
        let mounted = true;

        async function ensureItems() {
            setLoadingItems(true);
            try {
                if (Array.isArray(items) && items.length > 0) {
                    // gunakan items dari parent
                    const normalized = items.map(it => ({
                        id: it.id,
                        sku: it.sku ?? it.item_sku ?? String(it.id ?? ""),
                        name: it.name ?? it.item_name ?? `Item ${it.id ?? ""}`,
                    }));
                    if (!mounted) return;
                    setLocalItems(normalized);
                    if ((!form.itemSku || form.itemSku === "") && normalized.length) {
                        setForm(s => ({ ...s, itemSku: normalized[0].sku }));
                    }
                    return;
                }

                // fallback: ambil semua item dari server (fetchAllItems iterates pages)
                const arr = await fetchAllItems({ perPage: 500 });
                const raw = Array.isArray(arr) ? arr : (arr?.data ?? []);
                const normalized = raw.map(it => ({
                    id: it.id,
                    sku: it.sku ?? it.item_sku ?? String(it.id ?? ""),
                    name: it.name ?? it.item_name ?? `Item ${it.id ?? ""}`,
                }));
                if (!mounted) return;
                setLocalItems(normalized);
                if ((!form.itemSku || form.itemSku === "") && normalized.length) {
                    setForm(s => ({ ...s, itemSku: normalized[0].sku }));
                }
            } catch (err) {
                console.error("AddOutgoingModalContent: failed to load items", err);
            // optional: show Swal warning if necessary
            } finally {
                if (mounted) setLoadingItems(false);
            }
        }

        ensureItems();

        return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items]);



    // whenever user changes dateLocal, regenerate transaction code to match that year
    useEffect(() => {
        // regenerate code using the selected dateLocal
        setForm((prev) => {
            // if dateLocal missing/invalid still gen with fallback
            const newCode = genCode(prev.dateLocal);
            // only update code if it's different to avoid needless updates
            if (prev.code === newCode) return prev;
            return { ...prev, code: newCode };
        });
    }, [form.dateLocal]); // when dateLocal changes => update code

    const makeId = () =>
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // expose submit method — this returns payload (or false if validation fail)
    useImperativeHandle(
        ref,
        () => ({
            submit: handleSubmit,
        }),
        [form, attachments]
    );

    function handleChange(e) {
        const { name, value, type } = e.target;
        setForm((s) => ({ ...s, [name]: type === "number" ? Number(value) : value }));
    }

    function handleFiles(files = []) {
        if (!Array.isArray(files) || files.length === 0) return;

        const existingKey = new Set(attachments.map(a => `${a.name}::${a.size}`));
        const uniqueFiles = files.filter(f => {
            const key = `${f.name}::${f.size}`;
            if (existingKey.has(key)) return false;
            existingKey.add(key);
            return true;
        });

        if (uniqueFiles.length === 0) return;

        const allowedRemaining = MAX_FILES - attachments.length;
        if (allowedRemaining <= 0) {
            Swal.fire({
                icon: "error",
                title: "Upload limit",
                text: `Maximum ${MAX_FILES} images allowed.`,
                confirmButtonColor: "#dc2626",
            });
            return;
        }

        const filesToAdd = uniqueFiles.slice(0, allowedRemaining);
        const nextAttachments = [];

        for (const f of filesToAdd) {
            if (!f) continue;
            if (f.size > MAX_FILE_MB * 1024 * 1024) {
                Swal.fire({
                    icon: "error",
                    title: "File too large",
                    text: `${f.name} exceeds ${MAX_FILE_MB} MB`,
                    confirmButtonColor: "#dc2626",
                });
                continue;
            }
            const id = makeId();
            const url = URL.createObjectURL(f);
            nextAttachments.push({ id, file: f, name: f.name, size: f.size, url });
        }

        if (nextAttachments.length > 0) {
            setAttachments((prev) => [...prev, ...nextAttachments]);
        }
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
        const files = Array.from(e.dataTransfer.files || []);
        handleFiles(files);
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
        if (!form.itemSku) {
            await Swal.fire({ icon: "error", title: "Validation Error", text: "Please choose an item.", confirmButtonColor: "#dc2626" });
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

    // IMPORTANT: submit returns payload object (attachments as File[]). Parent will post to API.
    async function handleSubmit(e) {
        if (e?.preventDefault) e.preventDefault();

        const ok = await validate();
        if (!ok) return false;

        const isoDate = new Date(form.dateLocal).toISOString();

        // return payload (do NOT call onSave here)
        const payload = {
            code: form.code,
            date: isoDate,
            itemSku: form.itemSku,        // parent will map sku -> item_id
            quantity: Number(form.quantity),
            notes: form.note?.trim(),
            createdById: currentUser?.id ?? null,
            createdByName: currentUser?.name ?? null,
            attachments: attachments.map(a => a.file), // array of File objects
        };

        // return payload so parent can call API and handle success
        return payload;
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
                                name="itemSku"
                                id="itemSku"
                                type="select"
                                value={form.itemSku}
                                onChange={handleChange}
                                options={[
                                    { value: "", label: loadingItems ? "-- Loading items... --" : "-- Select item --" },
                                    ...localItems.map((it) => ({
                                        value: it.sku ?? String(it.id ?? ''),
                                        label: `${it.sku ?? it.id ?? ''} — ${it.name ?? it.item_name ?? 'Unnamed item'}`,
                                    }))
                                ]}
                                />
                            </div>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <Input
                                    label="Date & Time"
                                    name="dateLocal"
                                    type="datetime-local"
                                    value={form.dateLocal}
                                    onChange={handleChange}
                                />
                            </div>
                            <div>
                                <Input label="Quantity" name="quantity" id="quantity" type="number" value={form.quantity} onChange={handleChange} />
                            </div>
                        </div>

                    </div>

                    <div>
                        <div>
                            <Input label="Note" name="note" id="note" value={form.note} onChange={handleChange} placeholder="Optional note" />
                        </div>
                    </div>

                    {/* attachment */}
                    <div>
                        <label className="text-sm text-[var(--color-text)]">Attachments (photos)</label>
                        <div className="mt-2 grid grid-cols-1 md:grid-cols-[2fr_3fr] gap-4 items-start">
                            <div>
                                <div
                                    ref={dropRef}
                                    onDragOver={handleDragOver}
                                    onDrop={handleDrop}
                                    className="p-8 border-2 border-dashed rounded flex flex-col items-center justify-center text-center bg-gray-50"
                                >
                                    <CloudUpload className="text-gray-400 w-12 h-12" />
                                    <div className="mb-2 text-gray-500 text-sm font-semibold">
                                        Drag &amp; drop your files here,
                                        <p className="font-light text-xs">or click upload button</p>
                                    </div>

                                    <div className="flex gap-2">
                                        <input
                                            ref={fileInputRef}
                                            onChange={(e) => {
                                                handleFiles(Array.from(e.target.files || []));
                                                e.target.value = null;
                                            }}
                                            type="file"
                                            accept="image/*"
                                            multiple
                                            className="hidden"
                                        />
                                    </div>
                                </div>
                                <div className="text-xs text-red-600 mt-2">Maximum upload {MAX_FILES} images</div>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <Button icon={<Plus />} onClick={() => fileInputRef.current?.click()} variant="info" size="md">
                                        Upload image
                                    </Button>
                                </div>

                                <div className="text-sm font-semibold text-gray-500 mb-2">Uploaded Files</div>

                                {attachments.length === 0 ? (
                                    <div className="text-xs text-gray-400">No files uploaded yet</div>
                                    ) : (
                                    <ul className="space-y-3">
                                        {attachments.map((a) => (
                                        <li key={a.id} className="flex items-center gap-3">
                                            <img src={a.url} alt={a.name} className="w-16 h-12 object-cover rounded border" />
                                            <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium truncate">{a.name}</div>
                                            </div>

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

export default AddOutgoingModalContent;
