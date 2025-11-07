import React, { useEffect, useMemo, useRef, useState, forwardRef, useImperativeHandle } from "react";
import Button from "../../Buttons";
import Input from "../../Input";
import { Plus, Trash2, CloudUpload } from "lucide-react";

import { buildCategoryIconUrl } from "../../../utils/url";
import { getCategories } from "../../../services/dataService"; // <-- import fallback

const AddItemModalContent = forwardRef(function AddItemModalContent({ onSave, categories: categoriesProp }, ref) {
    // categoriesProp from parent (ItemsManagement) or fallback to service
    const categories = categoriesProp ?? (typeof getCategories === "function" ? getCategories() : []) ?? [];

    const [categoryId, setCategoryId] = useState("");
    const [itemName, setItemName] = useState("");
    const [itemCode, setItemCode] = useState("");
    const [brand, setBrand] = useState("");
    const [quantity, setQuantity] = useState("");
    const [description, setDescription] = useState("");
    const [attachments, setAttachments] = useState([]); // { id, file, name, url }
    const fileInputRef = useRef(null);
    const dropRef = useRef(null);

    const selectedCategory = useMemo(() => categories.find((c) => String(c.id) === String(categoryId)) || null, [categories, categoryId]);

    // build icon url from selectedCategory (uses util, with fallback)
    const iconUrl = useMemo(() => {
        if (!selectedCategory) return null;
        // prefer explicit field if present
        if (selectedCategory.category_icon) {
            try {
                return buildCategoryIconUrl(selectedCategory.category_icon);
            } catch {
                // fallback
                return `/storage/category_icons/${selectedCategory.category_icon}`;
            }
        }
        // some records might have 'icon_url' precomputed
        if (selectedCategory.icon_url) return selectedCategory.icon_url;
        return null;
    }, [selectedCategory]);

    const skuPreview = useMemo(() => {
        const cleanedCode = String(itemCode || "").toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9\-]/g, "");
        const catCode = (selectedCategory?.category_code || "").toUpperCase();
        if (!catCode && !cleanedCode) return "";
        if (!catCode) return cleanedCode;
        if (!cleanedCode) return `${catCode}-`;
        return `${catCode}-${cleanedCode}`;
    }, [selectedCategory, itemCode]);

    // cleanup object URLs on unmount / attachments change
    useEffect(() => {
        return () => {
            attachments.forEach((a) => a.url && a.url.startsWith("blob:") && URL.revokeObjectURL(a.url));
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // drag & drop
    useEffect(() => {
        const el = dropRef.current;
        if (!el) return;
        const onDragOver = (e) => { e.preventDefault(); el.classList.add("ring-2", "ring-dashed"); };
        const onDragLeave = () => { el.classList.remove("ring-2", "ring-dashed"); };
        const onDrop = (e) => { 
            e.preventDefault(); 
            el.classList.remove("ring-2", "ring-dashed"); 
            if (e.dataTransfer?.files) handleFiles(Array.from(e.dataTransfer.files)); 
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

    const MAX_FILES = 3;
    const handleFiles = (files) => {
        if (!files || files.length === 0) return;
        const incoming = files.filter((f) => f.type && f.type.startsWith("image/")).slice(0, MAX_FILES - attachments.length);
        if (incoming.length === 0) return;
        const newFiles = incoming.map((f) => {
            const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            return { id, file: f, name: f.name, url: URL.createObjectURL(f), status: "done" };
        });
        setAttachments((prev) => [...prev, ...newFiles]);
    };

    const removeAttachment = (id) => {
        setAttachments((prev) => {
            const rem = prev.find((p) => p.id === id);
            if (rem?.url && rem.url.startsWith("blob:")) URL.revokeObjectURL(rem.url);
            return prev.filter((p) => p.id !== id);
        });
    };

    const validate = () => {
        if (!categoryId) return "Category is required.";
        if (!itemName.trim()) return "Item Name is required.";
        if (!itemCode.trim()) return "Item Code is required.";
        if (quantity === "" || Number.isNaN(Number(quantity))) return "Initial Amount must be a number.";
        return null;
    };

    const doSubmit = () => {
        const err = validate();
        if (err) {
            // nicer UX than alert but keep behaviour consistent
            window.alert(err);
            return false;
        }

        // Build FormData (for API) - attachments[] (multiple)
        const fd = new FormData();
        fd.append('item_name', itemName.trim());
        fd.append('item_code', String(itemCode || "").toUpperCase().trim());
        fd.append('sku', skuPreview);
        if (brand) fd.append('item_brand', brand.trim());
        if (categoryId) fd.append('category_id', categoryId);
        fd.append('item_quantity', String(Number(quantity || 0)));
        if (description) fd.append('item_description', description.trim());

        // append files as attachments[] (multiple)
        attachments.forEach((a) => {
            if (a.file) fd.append('attachments[]', a.file, a.name);
        });

        return fd;
    };

    // expose submit to parent
    useImperativeHandle(ref, () => ({
        submit: doSubmit
    }), [categoryId, itemName, itemCode, brand, quantity, description, attachments, skuPreview]);

    return (
        <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-4">
                    <div className="flex gap-3 items-center">
                        <div className="w-14 h-14 flex items-center justify-center bg-gray-50 rounded-md border border-gray-300">
                            {iconUrl ? (
                                // ensure iconUrl is absolute or relative path handled by browser
                                <img src={iconUrl} alt={selectedCategory?.category_name} className="max-h-10 max-w-10 object-contain" />
                            ) : (
                                <div className="text-xs text-gray-400">Icon</div>
                            )}
                        </div>

                        <div className="flex-1">
                            <Input
                                label="Category"
                                type="select"
                                value={categoryId}
                                onChange={(e) => setCategoryId(e.target.value)}
                                options={[{ value: "", label: "-- Select category --" }, ...categories.map((c) => ({ value: c.id, label: c.category_name }))]}
                            />
                        </div>
                    </div>

                    <div>
                        <Input label="Item Code" value={itemCode} onChange={(e) => setItemCode(e.target.value.toUpperCase())} placeholder="e.g. PEN2B12" />
                        <p className="text-xs text-gray-500 mt-1">The item code will be combined with the category code to form the SKU.</p>
                    </div>

                    <Input label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
                </div>

                <div className="space-y-4">
                    <Input label="Item Name" value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Pensil 2B pack 12" />
                    <Input label="SKU (auto)" value={skuPreview} readOnly disabled className="bg-gray-100" />
                    <div className="text-xs text-red-600 -mt-3">*SKU will be generated automatically from category code + item code.</div>
                    <Input label="Initial Amount" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/[^\d]/g, ""))} placeholder="0" />
                </div>

                <div className="md:col-span-2">
                    <label className="text-sm text-[var(--color-text)]">Description</label>
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
                </div>
            </div>

            <div className="mt-4">
                <label className="text-sm text-[var(--color-text)]">Attachments (photos)</label>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-[2fr_3fr] gap-4 items-start">
                    <div>
                        <div ref={dropRef} className="p-8 border-2 border-dashed rounded flex flex-col items-center justify-center text-center bg-gray-50">
                            <CloudUpload className="text-gray-400 w-15 h-15" />
                            <div className="mb-2 text-gray-500 text-sm font-semibold">
                                Drag & drop your files here,
                                <p className="font-light text-xs">or click upload button</p>
                            </div>
                            <div className="flex gap-2">
                                <input
                                    ref={fileInputRef}
                                    onChange={(e) => { handleFiles(Array.from(e.target.files || [])); e.target.value = null; }}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                />
                                <Button icon={<Plus />} variant="info" size="md" onClick={() => fileInputRef.current?.click()}>Upload image</Button>
                            </div>
                        </div>
                        <div className="text-xs text-red-600 mt-2">Maximum upload {MAX_FILES} images</div>
                    </div>

                    <div className="space-y-3">
                        <div className="text-sm font-semibold text-gray-500 mb-2">Uploaded Files</div>
                        {attachments.length === 0 ? <div className="text-xs text-gray-400">No files uploaded yet</div> : (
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
    );
});

export default AddItemModalContent;
