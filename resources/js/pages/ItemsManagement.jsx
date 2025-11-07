import React, { useMemo, useState, useEffect, useRef } from "react";
import { useAuth } from "../auth";
import ItemsTableContent from "../components/table-contents/ItemsTableContent";
import Paginations from "../components/Paginations";
import Input from "../components/Input";
import { Eraser, Plus, Save } from 'lucide-react';
import Button from "../components/Buttons";
import ModalWrapper from "../layouts/ModalWrapper";
import AddItemModalContent from "../components/modal-contents/items-modal-contents/AddItemModalContent";
import Swal from "sweetalert2";

import { fetchItems, createItem, updateItem, deleteItem } from "../services/item";
import api from "../services/api";

export default function ItemsManagement() {
    const { user } = useAuth();

    // server-driven data
    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [loading, setLoading] = useState(false);

    // filters & pagination
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [brandFilter, setBrandFilter] = useState("");       // <-- brand filter
    const [categoryFilter, setCategoryFilter] = useState(""); // if you use category filter client-side
    const [perPage, setPerPage] = useState(5);
    const [page, setPage] = useState(1);

    // categories + brands
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]); // options for brand dropdown

    // modal state
    const [showAddModal, setShowAddModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const addItemRef = useRef(null);

    // debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
        return () => clearTimeout(t);
    }, [searchTerm]);

    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, perPage, brandFilter, categoryFilter]);

    // load categories for dropdown (optional endpoint)
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const res = await api.get("/categories"); // expects array
                if (!mounted) return;
                setCategories(res.data || []);
            } catch (err) {
                console.warn("Failed to load categories", err);
                setCategories([]);
            }
        })();
        return () => { mounted = false; };
    }, []);

    // --- NEW: load list of available brands from items' item_brand column ---
    // This runs once on mount and populates `brands` with unique item_brand values.
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                // request many items in one go to derive brands.
                // adjust perPage if you expect >10000 rows in production.
                const all = await fetchItems({ page: 1, perPage: 10000, q: "", brand: "", category: "" });
                const data = all.data ?? [];
                const derived = Array.isArray(data)
                    ? Array.from(new Set(data.map(i => (i.item_brand || "").trim()).filter(Boolean))).sort()
                    : [];
                if (!mounted) return;
                setBrands(derived);
            } catch (err) {
                console.warn("Failed to derive brands from items:", err);
                // leave brands as [] — UI will still work
            }
        })();
        return () => { mounted = false; };
    }, []);

    // load items from server (paginated) including brand param & q etc
    const loadItems = async (p = page, pp = perPage, q = debouncedSearch, brand = brandFilter, category = categoryFilter) => {
        setLoading(true);
        try {
            // send brand and category as query params so server can filter
            const res = await fetchItems({ page: p, perPage: pp, q, brand, category });
            const data = res.data ?? [];
            setItems(data);
            setTotal(Number(res.total ?? 0));
            setCurrentPage(Number(res.current_page ?? p));
            setLastPage(Number(res.last_page ?? 1));

            // keep this fallback in case brands are empty — derive from current page
            if ((!brands || brands.length === 0) && Array.isArray(data)) {
                const derived = Array.from(new Set(data.map(i => (i.item_brand || "").trim()).filter(Boolean))).sort();
                setBrands(derived);
            }
        } catch (err) {
            console.error("fetchItems error", err);
            Swal.fire({ icon: "error", title: "Gagal memuat data", text: err?.response?.data?.message || err.message || "Please try again" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!mounted) return;
            await loadItems(page, perPage, debouncedSearch, brandFilter, categoryFilter);
        })();
        return () => { mounted = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, perPage, debouncedSearch, brandFilter, categoryFilter]);

    // modal open/close
    const openAdd = () => setShowAddModal(true);
    const closeAdd = () => setShowAddModal(false);

    // Save flow (child submit returns FormData)
    const handleSave = async () => {
        if (!addItemRef.current) return;
        try {
            const result = await addItemRef.current.submit();
            if (!result) return;
            setIsSaving(true);

            let payload = result;
            if (!(result instanceof FormData)) {
                const fd = new FormData();
                Object.keys(result).forEach((k) => { const v = result[k]; if (v !== undefined && v !== null) fd.append(k, v); });
                payload = fd;
            }

            const res = await createItem(payload);
            const created = res.data ?? res;

            // reload first page (to show newly created item properly)
            await loadItems(1, perPage, debouncedSearch, brandFilter, categoryFilter);
            setPage(1);
            setShowAddModal(false);

            await Swal.fire({ icon: "success", title: "Added", text: `"${created.item_name ?? created.name}" berhasil ditambahkan.`, timer: 1400, showConfirmButton: false });
        } catch (err) {
            console.error("createItem error", err);
            const message = err?.response?.data?.message || err.message || "Failed to add item";
            if (err?.response?.data?.errors) {
                const errs = err.response.data.errors;
                const first = (errs && Object.values(errs).flat()[0]) || message;
                Swal.fire({ icon: "error", title: "Gagal", text: first });
            } else {
                Swal.fire({ icon: "error", title: "Gagal", text: message });
            }
        } finally {
            setIsSaving(false);
        }
    };

    // delete handler (now using deleteItem service)
    const handleDeleteFromTable = async (item) => {
        try {
            setLoading(true);
            await deleteItem(item.id);
            // reload current page (ensure page still valid)
            await loadItems(page, perPage, debouncedSearch, brandFilter, categoryFilter);

            await Swal.fire({ icon: "success", title: "Deleted", text: `Item "${item.item_name ?? item.name}" berhasil dihapus.`, timer: 1400, showConfirmButton: false });
        } catch (err) {
            console.error(err);
            Swal.fire({ icon: "error", title: "Error", text: err?.response?.data?.message || err.message || "Gagal menghapus" });
        } finally {
            setLoading(false);
        }
    };

    const handleEditFromTable = async (payload) => {
        // payload expected: FormData OR plain object (but Edit modal now returns FormData)
        try {
            setIsSaving(true);

            // determine id
            let id = null;
            if (payload instanceof FormData) {
                id = payload.get('id') || payload.get('item_id');
            } else {
                id = payload?.id ?? payload?.item_id ?? null;
            }
            if (!id) {
                throw new Error("Missing item id");
            }

            // call update API
            const res = await updateItem(id, payload);
            // optionally show the updated name
            const updatedName = (res.data?.item_name ?? res.item_name) || (payload instanceof FormData ? (payload.get('item_name') || '') : (payload.item_name || payload.name || ''));

            // reload current page of items
            await loadItems(page, perPage, debouncedSearch, brandFilter, categoryFilter);

            await Swal.fire({
                icon: "success",
                title: "Updated",
                text: `"${updatedName}" berhasil diperbarui.`,
                timer: 1400,
                showConfirmButton: false,
            });
        } catch (err) {
            console.error("updateItem error:", err);
            const message = err?.response?.data?.message || err.message || "Gagal memperbarui item";
            Swal.fire({ icon: "error", title: "Gagal", text: message });
        } finally {
            setIsSaving(false);
        }
    };

    const totalPages = Math.max(1, Math.ceil((total || 0) / perPage));
    const safeCurrentPage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (safeCurrentPage - 1) * perPage;

    const footerNode = (
        <div className="flex items-center justify-between py-1">
            <Button variant="neutral" size="md" onClick={closeAdd} disabled={isSaving}>Close</Button>
            <Button variant="primary" size="md" icon={<Save />} onClick={handleSave} disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Item"}
            </Button>
        </div>
    );

    return (
        <div>
            <h1 className="text-2xl font-bold mb-8">Items Management</h1>

            <div className="space-y-5">
                <div className="flex justify-end">
                    {(user?.role === "admin" || user?.role === "manager") && (
                        <Button icon={<Plus />} variant="primary" size="md" onClick={openAdd}>Add New Item</Button>
                    )}
                </div>

                <div className="bg-white p-5 rounded-xl shadow mb-4">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-center gap-6">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                            <div style={{ minWidth: 240 }}>
                                <Input label="Search" type="text" id="searchItems" placeholder="Search by name or SKU..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                            </div>

                            {/* Brand filter */}
                            <div style={{ minWidth: 200 }}>
                                <Input
                                    label="Brand"
                                    type="select"
                                    id="filterBrand"
                                    value={brandFilter}
                                    onChange={(e) => setBrandFilter(e.target.value)}
                                    options={[{ value: "", label: "-- All Brands --" }, ...brands.map(b => ({ value: b, label: b }))]}
                                />
                            </div>

                            {/* Category filter (optional) */}
                            <div style={{ minWidth: 220 }}>
                                <Input label="Category" type="select" id="filterCategory" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} options={[{ value: "", label: "-- All Categories --" }, ...categories.map(c => ({ value: c.id, label: c.category_name }))]} />
                            </div>

                            <Input label="Show" type="select" id="perPage" value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} options={[5, 8, 10, 25].map((opt) => ({ value: opt, label: opt }))} />
                        </div>

                        <div className="self-end">
                            <Button icon={<Eraser />} iconOnly ariaLabel="Clear" variant="neutral" size="md" onClick={() => { setSearchTerm(""); setBrandFilter(""); setCategoryFilter(""); }} />
                        </div>
                    </div>
                </div>

                <div>
                    <ItemsTableContent 
                        user={user} 
                        items={items} 
                        onEdit={handleEditFromTable} 
                        onDelete={handleDeleteFromTable} 
                        startIndex={startIdx} 
                        loading={loading} 
                    />
                    <div className="mt-4">
                        <Paginations 
                            total={total} 
                            currentPage={currentPage} 
                            perPage={perPage} 
                            onPageChange={(p) => setPage(p)} 
                            showPerPageControl={false} 
                            perPageOptions={[5,8,10,25]} 
                            showPageNumbers 
                        />
                    </div>
                </div>
            </div>

            <ModalWrapper isOpen={showAddModal} onClose={closeAdd} title="Add Item" size="md" footer={footerNode}>
                <AddItemModalContent ref={addItemRef} categories={categories} />
            </ModalWrapper>
        </div>
    );
}
