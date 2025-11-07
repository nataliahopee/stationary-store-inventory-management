import React, { useMemo, useState, useEffect, useRef } from "react";
import { useAuth } from "../auth";
import { Download, Plus, Eraser, Save, FolderDown } from 'lucide-react';
import Button from "../components/Buttons";
import IncomingTableContent from "../components/table-contents/IncomingTableContent";
import Paginations from "../components/Paginations";
import Input from "../components/Input";
import { fetchItems, fetchAllItems } from "../services/item";

import ModalWrapper from "../layouts/ModalWrapper";
import AddIncomingModalContent from "../components/modal-contents/incoming-modal-contents/AddIncomingModalContent";
import ShowInAttachmentModalContent from "../components/modal-contents/incoming-modal-contents/ShowInAttachmentModalContent";
import EditIncomingModalContent from "../components/modal-contents/incoming-modal-contents/EditIncomingModalContent";
import ModalDangerContent from "../components/modal-contents/ModalDangerContent";
import ExportTransactionModalContent from "../components/modal-contents/ExportTransactionModalContent";
import Swal from "sweetalert2";
import { exportRowsToXlsx } from "../utils/exportXlsx";

import { fetchIncomingTransactions, deleteIncomingTransaction, exportIncomingReport } from "../services/incomingTransaction";


/**
 * Helper quick preset -> returns { from: Date|null, to: Date|null }
 * - from/to null means "no date filter" (All)
 */
function presetToRange(key) {
    const now = new Date();
    const startOfDay = (d) => { d.setHours(0,0,0,0); return d; };
    const endOfDay = (d) => { d.setHours(23,59,59,999); return d; };

    if (!key || key === "all") return { from: null, to: null };

    if (key === "today") {
        const f = startOfDay(new Date());
        const t = endOfDay(new Date());
        return { from: f, to: t };
    }

    if (key === "last7") {
        const t = endOfDay(new Date());
        const f = startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)); // last 7 days includes today
        return { from: f, to: t };
    }

    if (key === "thisMonth") {
        const f = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
        const t = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));
        return { from: f, to: t };
    }

    if (key === "thisYear") {
        const f = startOfDay(new Date(now.getFullYear(), 0, 1));
        const t = endOfDay(new Date(now.getFullYear(), 11, 31));
        return { from: f, to: t };
    }

    return { from: null, to: null };
}

export default function Incoming() {
    const { user } = useAuth();

    const [showAdd, setShowAdd] = useState(false);
    const [addSaving, setAddSaving] = useState(false);
    const addRef = useRef(null);

    const handleAddIncoming = (payload) => {
        // prepend the new transaction into state
        setTransactions((prev) => [payload, ...prev]);
        // close modal
        setShowAdd(false);
        // show success alert
        Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: `Transaksi masuk "${payload.code}" berhasil ditambahkan.`,
            timer: 1400,
            showConfirmButton: false,
        });
    };

    const [showAttModal, setShowAttModal] = useState(false);
    const [attList, setAttList] = useState([]);
    const [attInitialIndex, setAttInitialIndex] = useState(0);

    // handler untuk membuka modal attachment
    const handleOpenAttachments = (tx, initialIndex = 0) => {
        const a = Array.isArray(tx.attachments) ? tx.attachments : [];
        setAttList(a);
        setAttInitialIndex(initialIndex || 0);
        setShowAttModal(true);
    };

    const handleCloseAttachments = () => {
        setShowAttModal(false);
        setAttList([]);
        setAttInitialIndex(0);
    };

    const [showEdit, setShowEdit] = useState(false);
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editTx, setEditTx] = useState(null);
    const editRef = useRef(null);

    const handleOpenEdit = (tx) => {
        setEditTx(tx);
        setShowEdit(true);
    };

    const handleCloseEdit = () => {
        setShowEdit(false);
        setEditTx(null);
    };

    const handleSaveEdit = (updated) => {
        // updated = payload returned dari EditIncomingModalContent
        setTransactions((prev) => prev.map((t) => (String(t.id) === String(updated.id) ? { ...t, ...updated } : t)));
        setShowEdit(false);

        Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: `Transaksi "${updated.code}" berhasil diubah.`,
            timer: 1500,
            showConfirmButton: false,
        });
    };

    // modal delete for incoming transaction
    const [deletingTransaction, setDeletingTransaction] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);

    const handleDeleteIncoming = (tx) => {
        setDeletingTransaction(tx);
    };

    const cancelDeleteIncoming = () => {
        if (deleteSubmitting) return;
        setDeletingTransaction(null);
    };

    const performDeleteIncoming = async () => {
        if (!deletingTransaction) return;
        setDeleteSubmitting(true);
        try {
            // call API to soft-delete
            await deleteIncomingTransaction(deletingTransaction.id);

            // remove from local UI state only on success
            setTransactions((prev) => prev.filter((t) => String(t.id) !== String(deletingTransaction.id)));

            // success toast
            Swal.fire({
                icon: "success",
                title: "Terhapus",
                text: `Transaksi "${deletingTransaction.code ?? deletingTransaction.id}" berhasil dihapus.`,
                timer: 1500,
                showConfirmButton: false,
            });

            setDeletingTransaction(null);
        } catch (err) {
            console.error("delete incoming error:", err);
            const msg =
                err?.response?.data?.message ||
                (err?.response?.data?.errors ? Object.values(err.response.data.errors).flat().join(" ") : "Failed to delete transaction.");
            await Swal.fire({ icon: "error", title: "Failed", text: msg });
            // keep modal open so user can retry or cancel
        } finally {
            setDeleteSubmitting(false);
        }
    };


    const [showExport, setShowExport] = useState(false);
    const exportRef = useRef(null);
    const [exporting, setExporting] = useState(false);


    // raw data
    const [transactions, setTransactions] = useState([]);
    const [loadingTransactions, setLoadingTransactions] = useState(true);

    useEffect(() => {
        let mounted = true;
        (async () => {
            setLoadingTransactions(true);
            try {
            // ambil banyak record; atur per_page sesuai kebutuhan (atau pakai server-side pagination)
            const resp = await fetchIncomingTransactions({ per_page: 1000 });
            // resp is paginated object { data: [...], meta: {...} } if using ->paginate()
            const data = resp.data ?? resp; // handle either
            if (!mounted) return;
            // Normalisasi supaya setiap tx punya attachments array dan item fields
            const arr = (data.data ?? data).map(tx => ({
                ...tx,
                code: tx.in_code ?? tx.code ?? '',
                itemSku: tx.item?.sku ?? tx.item_sku ?? '',
                itemName: tx.item?.item_name ?? tx.item?.item_name ?? tx.item?.name ?? '',
                createdById: tx.created_by ?? (tx.creator?.id ?? null),
                createdByName: tx.creator?.name ?? (tx.created_by_name ?? null),
                attachments: (tx.attachments || []).map(a => ({ ...a, url: a.url || (a.file_path ? `/storage/${a.file_path}` : '') })),
            }));
            setTransactions(arr);
        } catch (e) {
            console.error('fetchIncomingTransactions error', e);
        // optional: show swal warning here
        } finally {
            if (mounted) setLoadingTransactions(false);
        }
        })();
        return () => { mounted = false; };
    }, []);


    // items (for item filter options) — load properly and request many items
    const [items, setItems] = useState([]);
    const [loadingItems, setLoadingItems] = useState(true);

    useEffect(() => {
        let mounted = true;
        (async () => {
            setLoadingItems(true);
            try {
                // fetchAllItems will iterate pages until all items collected
                const arr = await fetchAllItems({ perPage: 500 });
                if (!mounted) return;
                setItems(arr);
                console.log("[Incoming] fetched items count:", arr.length, arr.slice(0,5));
            } catch (err) {
                console.error("fetchAllItems error:", err);
                setItems([]);
            } finally {
                if (mounted) setLoadingItems(false);
            }
        })();
        return () => { mounted = false; };
    }, []);


    // derive unique item names (for select)
    const itemOptions = useMemo(() => {
        const s = new Set();
        transactions.forEach((tx) => {
            if (tx.itemName) s.add(tx.itemName);
        });
        return Array.from(s).sort();
    }, [transactions]);

    // derive available years from transactions (so year dropdown shows only relevant years)
    const years = useMemo(() => {
        const set = new Set();
        transactions.forEach((t) => {
            if (!t.date) return;
            const y = new Date(t.date).getFullYear();
            set.add(y);
        });
        const arr = Array.from(set).sort((a,b) => a - b);
        // always include current year
        const curr = new Date().getFullYear();
        if (!arr.includes(curr)) arr.push(curr);
        arr.sort((a,b)=>a-b);
        return arr;
    }, [transactions]);

    // filters & pagination state
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [selectedYear, setSelectedYear] = useState(() => {
        const now = new Date().getFullYear();
        // default to current year
        return now;
    });
    const [selectedItem, setSelectedItem] = useState(""); // item name
    const [preset, setPreset] = useState("all"); // default to this month (as requested earlier to show recent month)
    const [perPage, setPerPage] = useState(5);
    const [page, setPage] = useState(1);

    // debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(t);
    }, [search]);

    // when preset changes: if preset === 'all' we keep selectedYear as is. If preset !== 'all' we ignore year filter.
    // Reset to page 1 whenever filters/perPage/search/preset/item change
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, selectedYear, selectedItem, preset, perPage]);

    // compute date range from preset
    const { from: presetFrom, to: presetTo } = useMemo(() => presetToRange(preset), [preset]);

    // role-based visibility: admin/manager see all, staff only own
    const visibleByRole = useMemo(() => {
        if (!user || !user.role) return [];
        if (user.role === "admin" || user.role === "manager") return transactions;
        return transactions.filter((tx) => tx.createdById === user.id);
    }, [transactions, user]);

    // apply filters (date based on preset OR year filter)
    const filtered = useMemo(() => {
        const q = (debouncedSearch || "").toLowerCase();

        return visibleByRole.filter((tx) => {
        // date filter: if presetFrom/to set -> use that
        if (presetFrom && presetTo) {
            const d = new Date(tx.date);
            if (!(d >= presetFrom && d <= presetTo)) return false;
        } else {
            // no preset date range: apply year filter if set
            if (selectedYear) {
            const d = new Date(tx.date);
            if (d.getFullYear() !== Number(selectedYear)) return false;
            }
        }

        // item filter by name
        if (selectedItem) {
            if (!tx.itemName || tx.itemName !== selectedItem) return false;
        }

        // search: check code, itemName, itemSku, supplier, notes, createdByName
        if (q) {
            const hay = `${tx.code || ""} ${tx.itemName || ""} ${tx.itemSku || ""} ${tx.supplier || ""} ${tx.notes || ""} ${tx.createdByName || ""}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }

        return true;
        }).sort((a,b) => new Date(b.date) - new Date(a.date)); // newest first
    }, [visibleByRole, presetFrom, presetTo, selectedYear, selectedItem, debouncedSearch]);

    // pagination math
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (currentPage - 1) * perPage;

    const paginated = useMemo(() => {
        return filtered.slice(startIdx, startIdx + perPage);
    }, [filtered, startIdx, perPage]);

    const clearFilters = () => {
        setSearch("");
        setSelectedItem("");
        setSelectedYear(new Date().getFullYear());
        setPreset("all");
        setPage(1);
    };
    return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Incoming Transaction</h1>

            {/* compute privilege */}
            {(() => {
            const isPrivileged = ["admin", "manager"].includes(user?.role);

            return (
                <div className="space-y-5">
                {/* buttons section (Export only for admin/manager) */}
                <div className="flex gap-5 justify-end mt-8">
                    <Button icon={<Plus />} variant="primary" size="md" onClick={() => setShowAdd(true)}>
                    Add New Transaction
                    </Button>

                    {isPrivileged && (
                    <Button icon={<Download />} variant="secondary" size="md" onClick={() => setShowExport(true)}>
                        Export Report
                    </Button>
                    )}
                </div>

                {/* filters section (shared) */}
                <div className="bg-white p-5 rounded-xl shadow mb-4">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-center gap-6">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                        {/* Search */}
                        <div style={{ minWidth: "auto" }}>
                        <Input
                            label="Search"
                            type="text"
                            id="searchIncoming"
                            placeholder="Search code, item, supplier, notes, created by..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        </div>

                        {/* Item filter */}
                        <div style={{ minWidth: "auto" }}>
                        <Input
                            label="Item"
                            type="select"
                            id="filterItem"
                            value={selectedItem}
                            onChange={(e) => setSelectedItem(e.target.value)}
                            options={[{ value: "", label: "-- All Items --" }, ...itemOptions.map(n => ({ value: n, label: n }))]}
                        />
                        </div>

                        {/* Year filter */}
                        <div style={{ minWidth: "auto" }}>
                        <Input
                            label="Year"
                            type="select"
                            id="filterYear"
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(Number(e.target.value))}
                            options={[{ value: "", label: "-- All Years --" }, ...years.map(y => ({ value: y, label: y }))]}
                            disabled={preset !== "all"}
                        />
                        </div>

                        {/* Quick presets */}
                        <div style={{ minWidth: "auto" }}>
                        <Input
                            label="Quick Preset"
                            type="select"
                            id="presetSelect"
                            value={preset}
                            onChange={(e) => setPreset(e.target.value)}
                            options={[
                            { value: "all", label: "All" },
                            { value: "today", label: "Today" },
                            { value: "last7", label: "Last 7 days" },
                            { value: "thisMonth", label: "This Month" },
                            { value: "thisYear", label: "This Year" },
                            ]}
                        />
                        </div>

                        {/* Show per page */}
                        <div style={{ minWidth: "auto" }}>
                        <Input
                            label="Show"
                            type="select"
                            id="perPage"
                            value={perPage}
                            onChange={(e) => {
                            setPerPage(Number(e.target.value));
                            setPage(1);
                            }}
                            options={[5, 10, 25, 50].map((v) => ({ value: v, label: v }))}
                        />
                        </div>
                    </div>

                    {/* clear button */}
                    <div className="self-end">
                        <Button
                        icon={<Eraser />}
                        iconOnly
                        ariaLabel="Clear"
                        variant="neutral"
                        size="md"
                        onClick={clearFilters}
                        />
                    </div>
                    </div>
                </div>

                {/* table section (shared) */}
                <div>
                    <IncomingTableContent
                        user={user}
                        transactions={paginated}
                        startIndex={startIdx}
                        loading={loadingTransactions}
                        onInfo={(tx) => handleOpenAttachments(tx, 0)}
                        onEdit={handleOpenEdit}
                        onDelete={handleDeleteIncoming}
                    />

                    <div className="mt-4">
                        <Paginations
                            total={total}
                            currentPage={currentPage}
                            perPage={perPage}
                            onPageChange={(p) => setPage(p)}
                            showPerPageControl={false}
                            perPageOptions={[5, 10, 25, 50]}
                            showPageNumbers={true}
                        />
                    </div>
                </div>
                </div>
            );
            })()}

            {showAdd && (
                <ModalWrapper
                    isOpen={showAdd}
                    onClose={() => setShowAdd(false)}
                    title="Add Incoming Transaction"
                    size="lg"
                    footer={
                    <div className="flex justify-between py-1">
                        <Button variant="neutral" size="md" onClick={() => setShowAdd(false)} disabled={addSaving}>
                            Cancel
                        </Button>

                    {/* Save button: sekarang menunggu submit() dan menunjukkan "Saving..." */}
                        <Button
                            variant="primary"
                            size="md"
                            icon={<Save />}
                            onClick={async () => {
                                // jika ref belum ada, nothing to do
                                if (!addRef.current?.submit) return;

                                try {
                                    setAddSaving(true); // tampilkan saving...
                                    const ok = await addRef.current.submit(); // submit() harus mengembalikan true/false
                                    // jika submit sukses, child biasanya memanggil onSave -> parent handleAddIncoming akan menutup modal.
                                    // tapi jika kamu ingin menutup modal di parent setelah submit sukses, uncomment:
                                    // if (ok) setShowAdd(false);
                                } finally {
                                    setAddSaving(false);
                                }
                            }}
                            disabled={addSaving} // disable saat sedang menyimpan
                        >
                            {addSaving ? "Saving..." : "Save Transaction"}
                        </Button>
                    </div>
                    }
                >
                    <AddIncomingModalContent
                        ref={addRef}
                        items={items /* ensure `items` array available in this file */}
                        currentUser={user}
                        onSave={handleAddIncoming}
                        onClose={() => setShowAdd(false)}
                    />
                </ModalWrapper>
            )}

            {showAttModal && (
                <ModalWrapper
                    isOpen={showAttModal}
                    onClose={handleCloseAttachments}
                    title="Attachments"
                    size="md"
                    footer={
                        <div className="mt-4 flex justify-end">
                            <Button variant="neutral" size="md" onClick={handleCloseAttachments}>Close</Button>
                        </div>
                    }
                >
                    <ShowInAttachmentModalContent
                    attachments={attList}
                    initialIndex={attInitialIndex}
                    />
                </ModalWrapper>
            )}

            {showEdit && editTx && (
                <ModalWrapper
                        isOpen={showEdit}
                        onClose={handleCloseEdit}
                        title="Edit Incoming Transaction"
                        size="md"
                        footer={
                    <div className="flex justify-between py-1">
                        <Button variant="neutral" size="md" onClick={handleCloseEdit}>Cancel</Button>
                        <Button 
                            variant="primary" 
                            size="md" 
                            icon={<Save />} 
                            onClick={async () => {
                                if (!editRef.current?.submit) return;
                                try {
                                    setEditSubmitting(true);
                                    await editRef.current.submit();
                                } catch (err) {
                                    console.error("Edit submit failed:", err);
                                } finally {
                                    setEditSubmitting(false);
                                }
                            }}
                            disabled={editSubmitting}
                        >
                            {editSubmitting ? "Saving..." : "Save"}
                        </Button>
                    </div>
                    }
                >
                    <EditIncomingModalContent
                        ref={editRef}
                        initialData={editTx}
                        items={items}
                        onSave={handleSaveEdit}
                        onClose={handleCloseEdit}
                    />
                </ModalWrapper>
            )}

            {/* Delete confirmation modal (danger) for incoming transaction */}
                <ModalWrapper
                    isOpen={!!deletingTransaction}
                    onClose={cancelDeleteIncoming}
                    title="Delete Transaction"
                    size="sm"
                    position="top-center"
                    footer={
                        <div className="flex justify-end items-center gap-3">
                            <Button variant="neutral" size="md" onClick={cancelDeleteIncoming} disabled={deleteSubmitting}>Cancel</Button>
                            <Button variant="danger" size="md" onClick={performDeleteIncoming} disabled={deleteSubmitting}>
                                {deleteSubmitting ? "Deleting..." : "Delete"}
                            </Button>
                        </div>
                    }
                >
                {deletingTransaction && (
                    <ModalDangerContent
                        message={`Are you sure you want to delete transaction "${deletingTransaction.code ?? deletingTransaction.id}"? This action cannot be undone.`}
                        details={`Deleting this record will remove it from the transactions list. It will not automatically adjust stock or inventory — if you need to reverse stock changes, do that separately.`}
                    />
                )}
            </ModalWrapper>

            {showExport && (
                <ModalWrapper
                    isOpen={showExport}
                    onClose={() => setShowExport(false)}
                    title="Export Incoming Report"
                    size="sm"
                    position="top-center"
                    footer={
                    <div className="flex justify-end items-center gap-3">
                        <Button variant="neutral" size="md" onClick={() => setShowExport(false)}>Cancel</Button>
                        <Button
                            variant="secondary"
                            size="md"
                            icon={<FolderDown/>}
                            onClick={async () => {
                                const v = exportRef.current?.validate?.();
                                if (v && v.ok === false) {
                                    await Swal.fire({ icon: "error", title: "Validation", text: v.message || "Please complete the form.", confirmButtonColor: "#dc2626" });
                                    return;
                                }
                                const vals = exportRef.current?.getValues?.() || {};
                                const year = vals.year;
                                const month = vals.month; // "" or "1".."12"

                                // start exporting (modal stays open)
                                try {
                                    setExporting(true);

                                    // call backend export and download (this triggers file download)
                                    await exportIncomingReport({ year, month });

                                    // show success toast/popup for a short time, then close modal when popup resolves
                                    Swal.fire({
                                        icon: "success",
                                        title: "Exported",
                                        text: `Report generated`,
                                        timer: 1200,
                                        showConfirmButton: false,
                                    }).then(() => {
                                        setShowExport(false); // close modal after Swal dismisses
                                    });
                                } catch (err) {
                                    console.error('export error', err);
                                    Swal.fire({ icon: "error", title: "Failed", text: err?.response?.data?.message || err.message || 'Failed to export' });
                                } finally {
                                    setExporting(false);
                                }
                            }}
                            disabled={exporting}
                            >
                            {exporting ? "Exporting..." : "Export"}
                        </Button>

                    </div>
                    }
                >
                    <ExportTransactionModalContent
                    ref={exportRef}
                    transactions={transactions}
                    disabled={exporting}
                    />
                </ModalWrapper>
            )}


        </div>
    );

}
