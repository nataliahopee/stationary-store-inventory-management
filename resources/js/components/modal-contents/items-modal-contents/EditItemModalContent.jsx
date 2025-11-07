import React, { useEffect, useMemo, useRef, useState, forwardRef, useImperativeHandle } from "react";
import Input from "../../Input";
import Button from "../../Buttons";
import { Plus, Trash2, Upload } from "lucide-react";
import { getCategories } from "../../../services/dataService";

/**
 * EditItemModalContent
 * - item: existing item object
 * - submit() exposed via ref -> returns Promise resolving to payload (FormData or object)
 *
 * Behavior:
 * - Track attachments array, where items may come from server (have numeric id) or be newly added (have .file)
 * - removedAttachmentIds: ids of existing attachments to delete on server
 * - When replacing an existing attachment -> mark its id in removedAttachmentIds, and replace entry with a new local-file entry
 */
const EditItemModalContent = forwardRef(function EditItemModalContent({ item = {}, onClose }, ref) {
    const categories = getCategories?.() || [];

    // initial values (support different shapes)
    const initialName = item?.item_name ?? item?.name ?? "";
    const initialBrand = item?.item_brand ?? item?.brand ?? "";
    const initialDescription = item?.item_description ?? item?.description ?? "";
    const initialQuantity = item?.item_quantity ?? item?.quantity ?? 0;
    const initialSku = item?.sku ?? item?.item_code ?? item?.code ?? "";
    const initialCategoryId = item?.category_id ?? (item?.category?.id ?? "");

    const [name, setName] = useState(initialName);
    const [brand, setBrand] = useState(initialBrand);
    const [description, setDescription] = useState(initialDescription);

    // attachments: array of { id, name, url, size, uploadedAt, file? }
    const [attachments, setAttachments] = useState([]);
    // ids of existing attachments (server-side) that user removed / replaced
    const [removedAttachmentIds, setRemovedAttachmentIds] = useState([]);

    const fileInputRef = useRef(null);
    const replaceInputRefs = useRef({});
    const dropRef = useRef(null);
    const MAX_FILES = 3;

    // normalize incoming attachments from item
    useEffect(() => {
        const raw = Array.isArray(item?.attachments)
            ? item.attachments
            : item?.attachment
            ? [item.attachment]
            : [];
        const norm = raw
            .map((a, i) => {
                if (!a) return null;
                // a may be resource object with id, file_name, file_path, url accessor etc.
                const url = a.url ?? (a.file_path ? (window.location.origin + "/storage/" + a.file_path) : (a.path ?? ""));
                const name = a.file_name ?? a.name ?? (url ? url.split("/").pop() : `image-${i+1}`);
                return {
                    id: a.id ?? `srv_${i}_${Date.now()}`, // keep numeric id if present
                    name,
                    url,
                    size: a.size ?? null,
                    uploadedAt: a.uploaded_at ?? a.uploadedAt ?? null,
                    status: "done"
                };
            })
            .filter(Boolean);
        setAttachments(norm);
        setRemovedAttachmentIds([]);
    }, [item]);

    // drag & drop handlers
    useEffect(() => {
        const el = dropRef.current;
        if (!el) return;
        const onDragOver = (e) => { e.preventDefault(); el.classList.add("ring-2", "ring-dashed"); };
        const onDragLeave = () => { el.classList.remove("ring-2", "ring-dashed"); };
        const onDrop = (e) => {
            e.preventDefault();
            el.classList.remove("ring-2", "ring-dashed");
            const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith("image/"));
            handleAddFiles(files);
        };
        el.addEventListener("dragover", onDragOver);
        el.addEventListener("dragleave", onDragLeave);
        el.addEventListener("drop", onDrop);
        return () => {
            el.removeEventListener("dragover", onDragOver);
            el.removeEventListener("dragleave", onDragLeave);
            el.removeEventListener("drop", onDrop);
        };
    }, [attachments]);

    // add new files (global uploader)
    const handleAddFiles = (files) => {
        if (!files || files.length === 0) return;
        const allowed = files.slice(0, Math.max(0, MAX_FILES - attachments.length));
        if (!allowed.length) return;
        const newFiles = allowed.map((f) => {
            const id = `f_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
            return { id, name: f.name, file: f, url: URL.createObjectURL(f), size: f.size ?? null, uploadedAt: new Date().toISOString(), status: "done" };
        });
        setAttachments((prev) => [...prev, ...newFiles]);
    };

    const onAddClick = () => fileInputRef.current?.click();

    // helper to detect if an attachment entry is from server (existing)
    const isExistingAttachment = (att) => {
        if (!att || att.id == null) return false;
        // treat numeric ids (or ids not starting with "f_" as existing). We generated client ids prefixed with f_
        return !(String(att.id).startsWith("f_"));
    };

    // Replace an attachment (either existing or local)
    const handleReplace = (id, files) => {
        if (!files || files.length === 0) return;
        const f = files[0];
        setAttachments((prev) => prev.map((a) => {
            if (a.id !== id) return a;
            // if a is existing (server) we must mark its id to be removed
            if (isExistingAttachment(a)) {
                setRemovedAttachmentIds((old) => Array.from(new Set([...old, Number(a.id)])));
            }
            // revoke previous blob if any
            if (a.url && a.url.startsWith("blob:")) URL.revokeObjectURL(a.url);
            // return a new local-file entry (new client id)
            const newId = `f_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
            return { id: newId, name: f.name, file: f, url: URL.createObjectURL(f), size: f.size ?? null, uploadedAt: new Date().toISOString(), status: "done" };
        }));
    };

    // Remove attachment (delete from UI). If it was existing -> mark to remove on server.
    const removeAttachment = (id) => {
        setAttachments((prev) => {
            const rem = prev.find(p => p.id === id);
            if (rem?.url && rem.url.startsWith("blob:")) URL.revokeObjectURL(rem.url);
            // if existing, mark id for deletion
            if (rem && isExistingAttachment(rem)) {
                setRemovedAttachmentIds((old) => Array.from(new Set([...old, Number(rem.id)])));
            }
            return prev.filter(p => p.id !== id);
        });
    };

    const validate = () => {
        if (!name.trim()) return "Item Name is required.";
        return null;
    };

    /**
     * submit: build payload
     * - If there are new files (attachments with .file) or removedAttachmentIds non-empty -> build FormData
     * - else return plain object
     *
     * We do NOT call onSave here. Parent (ItemsTableContent) will call editRef.current.submit() and then call onEdit(payload).
     */
    const doSubmit = () => {
        const err = validate();
        if (err) {
            alert(err);
            return null;
        }

        const payloadObj = {
            id: item?.id ?? item?.item_id ?? null,
            item_name: name.trim(),
            item_brand: brand.trim() || null,
            item_description: description.trim() || null,
        };

        const newFiles = attachments.filter(a => !!a.file);
        if (newFiles.length > 0 || removedAttachmentIds.length > 0) {
            const fd = new FormData();
            if (payloadObj.id) fd.append("id", payloadObj.id);
            fd.append("item_name", payloadObj.item_name ?? "");
            if (payloadObj.item_brand !== null) fd.append("item_brand", payloadObj.item_brand);
            if (payloadObj.item_description !== null) fd.append("item_description", payloadObj.item_description);

            // append new files (multiple) as attachments[]
            newFiles.forEach((nf) => {
                fd.append("attachments[]", nf.file, nf.name);
            });

            // append removed ids
            removedAttachmentIds.forEach((rid) => {
                fd.append("remove_attachment_ids[]", String(rid));
            });

            // return FormData
            return fd;
        }

        // no file operations -> return plain object
        return payloadObj;
    };

    // expose submit()
    useImperativeHandle(ref, () => ({
        submit: doSubmit
    }), [name, brand, description, attachments, removedAttachmentIds, item]);

    // cleanup blob urls on unmount
    useEffect(() => {
        return () => {
            attachments.forEach(a => { if (a?.url && a.url.startsWith("blob:")) URL.revokeObjectURL(a.url); });
        };
    }, [attachments]);

    // read-only category object
    const categoryObj = useMemo(() => {
        if (!item) return null;
        if (item.category_id) return categories.find(c => String(c.id) === String(item.category_id)) || null;
        if (item.category?.id) return categories.find(c => String(c.id) === String(item.category.id)) || null;
        if (item.category_code) return categories.find(c => String(c.category_code) === String(item.category_code)) || null;
        return null;
    }, [item, categories]);

    return (
        <div className="flex flex-col gap-4">
            <div className="rounded-md bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-amber-800">
                Some fields are locked because they affect transactions and reports. For major changes (e.g., changing SKUs/categories), please create a new item.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <Input label="Category" type="select" value={initialCategoryId ?? ""} options={[{ value: "", label: "-- Select --" }, ...categories.map(c => ({ value: c.id, label: c.category_name }))]} onChange={() => {}} disabled />
                </div>

                <div>
                    <Input label="SKU (auto)" type="text" value={initialSku ?? ""} readOnly disabled />
                </div>

                <div>
                    <Input label="Item Name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
                </div>

                <div>
                    <Input label="Item Code" type="text" value={item?.item_code ?? item?.code ?? ""} readOnly disabled />
                </div>

                <div>
                    <Input label="Brand" type="text" value={brand} onChange={(e) => setBrand(e.target.value)} />
                </div>

                <div>
                    <Input label="Quantity" type="text" value={String(initialQuantity ?? "")} readOnly disabled />
                </div>

                <div className="md:col-span-2">
                    <label className="text-sm text-[var(--color-text)]">Description</label>
                    <textarea rows={4} className="w-full rounded-md border border-gray-300 px-3 py-2 mt-2" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
            </div>

            {/* Attachments */}
            <div>
                <label className="text-sm text-[var(--color-text)] mb-2 block">Attachment</label>

                <div className="mb-3 flex gap-3">
                    <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { handleAddFiles(Array.from(e.target.files || [])); e.target.value = null; }} />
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
                                        <input ref={(el) => { replaceInputRefs.current[a.id] = el; }} type="file" accept="image/*" className="hidden" onChange={(e) => { handleReplace(a.id, Array.from(e.target.files || [])); e.target.value = null; }} />
                                        <Button icon={<Upload />} iconOnly ariaLabel={`Replace ${a.name}`} variant="info" size="sm" onClick={() => replaceInputRefs.current[a.id]?.click?.()} className="shadow" />
                                        <Button icon={<Trash2 />} iconOnly ariaLabel={`Delete ${a.name}`} variant="danger" size="sm" onClick={() => removeAttachment(a.id)} className="shadow" />
                                    </div>
                                </div>
                                <div className="text-xs text-center mt-2 truncate w-40">{a.name}</div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
});

export default EditItemModalContent;
