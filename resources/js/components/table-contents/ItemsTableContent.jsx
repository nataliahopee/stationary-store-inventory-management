import React, { useMemo, useState, useRef } from "react";
import Table from "../Table";
import { Info, SquarePen, Trash2, Save } from 'lucide-react';
import Button from "../Buttons";
import ModalWrapper from "../../layouts/ModalWrapper";
import ShowInfoItemModalContent from "../modal-contents/items-modal-contents/ShowInfoItemModalContent";
import EditItemModalContent from "../modal-contents/items-modal-contents/EditItemModalContent";
import ModalDangerContent from "../modal-contents/ModalDangerContent";

/**
 * itemsProp expected to be array of item objects from API
 */
export default function ItemsTableContent({
    user,
    items: itemsProp = [],
    onEdit = null,    // expected to be async function (payload) => { ... }
    onDelete = null,
    onInfo = null,
    startIndex = 0,
    loading = false,
}) {
    const items = useMemo(() => {
        const raw = Array.isArray(itemsProp) ? itemsProp : [];
        return raw.map((it, idx) => ({ __no: startIndex + idx + 1, ...it }));
    }, [itemsProp, startIndex]);

    const [selectedItem, setSelectedItem] = useState(null);
    const [editingItem, setEditingItem] = useState(null);
    const editRef = useRef(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [performingAction, setPerformingAction] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false); // new: show saving state

    const handleInfo = (item) => { if (typeof onInfo === "function") return onInfo(item); setSelectedItem(item); };
    const handleEdit = (item) => { setEditingItem(item); };
    const handleDelete = (item) => { setDeletingItem(item); };

    const performDelete = async () => {
        if (!deletingItem) return;
        setPerformingAction(true);
        try {
            if (typeof onDelete === "function") {
                // pastikan mendukung promise/async
                await Promise.resolve(onDelete(deletingItem));
            }
        } catch (err) {
            console.error("Delete failed:", err);
            alert("Delete failed");
        } finally {
            setPerformingAction(false);
            setDeletingItem(null);
        }
    };

    // onSaveEdit: call parent's onEdit (if provided) but DO NOT close modal here.
    // Return whatever onEdit returns so caller can await it.
    const onSaveEdit = async (updatedPayload) => {
        if (typeof onEdit === "function") {
            return await Promise.resolve(onEdit(updatedPayload));
        }
        return updatedPayload;
    };

    // Handler for footer "Save changes" — calls child's submit(), then onSaveEdit, manages saving UI and closing modal.
    const handleSaveClick = async () => {
        if (!editRef.current || typeof editRef.current.submit !== "function") return;
        try {
            setIsSavingEdit(true);

            // submit() may return FormData or plain object or false (validation fail)
            const payload = await editRef.current.submit();
            if (!payload) {
                // validation failed inside child (child returned false)
                return;
            }

            // call onSaveEdit which calls parent's onEdit/update API
            await onSaveEdit(payload);

            // on success, close modal
            setEditingItem(null);
        } catch (err) {
            console.error("Save edit failed:", err);
            // optionally show toast / alert (parent may already show)
            alert(err?.message || "Failed to save");
        } finally {
            setIsSavingEdit(false);
        }
    };

    const renderActionButtons = (row) => {
        const infoBtn = (
            <Button icon={<Info/>} iconOnly ariaLabel="Info" variant="info" size="sm" onClick={() => handleInfo(row)} />
        );

        if (user?.role === "admin" || user?.role === "manager") {
            return (
                <div className="flex items-center gap-2">
                    {infoBtn}
                    <Button icon={<SquarePen/>} iconOnly ariaLabel="Edit" variant="warning" size="sm" onClick={() => handleEdit(row)} />
                    <Button icon={<Trash2/>} iconOnly ariaLabel="Delete" variant="danger" size="sm" onClick={() => handleDelete(row)} />
                </div>
            );
        }
        return <div className="flex justify-center items-center">{infoBtn}</div>;
    };

    const columns = [
        { header: "No", accessor: (r) => r.__no, width: "64px", className: "whitespace-nowrap text-xs text-center" },
        { header: "SKU", accessor: (r) => r.sku ?? r.item_code ?? "-", width: "auto", className: "whitespace-nowrap text-xs text-center" },
        {
            header: "Item Name",
            accessor: (r) => (
                <div className="flex items-center gap-3">
                    {/* <div className="w-10 h-10 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
                        {r.attachments && r.attachments.length > 0 ? (
                            <img
                                src={r.attachments[0].url ?? (window.location.origin + "/storage/" + (r.attachments[0].file_path || ""))}
                                alt={r.item_name}
                                className="object-cover w-full h-full"
                            />
                        ) : (
                            <span className="text-xs text-gray-500">{(r.item_name || "").split(" ").map(s=>s[0]).slice(0,2).join("")}</span>
                        )}
                    </div> */}
                    <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{r.item_name}</div>
                    </div>
                </div>
            )
        },
        { header: "Brand", accessor: (r) => r.item_brand ?? "-", width: "120px", className: "whitespace-nowrap text-xs text-center" },
        { header: "Category", accessor: (r) => (r.category ? (r.category.name ?? r.category.category_name) : "-"), width: "160px", className: "text-xs text-center" },
        {
            header: "Quantity",
            accessor: (r) => <span className={`font-semibold ${Number(r.item_quantity) <= 5 ? "text-red-600" : ""}`}>{r.item_quantity ?? 0}</span>,
            width: "100px",
            className: "text-center"
        },
        { header: "Description", accessor: (r) => <div className="text-xs text-gray-600 truncate" title={r.item_description}>{r.item_description}</div> },
        { header: "Action", accessor: (r) => renderActionButtons(r), width: "180px", className: "whitespace-nowrap text-center" },
    ];

    const headerClassName = "bg-[var(--color-neutral)] text-[var(--color-text)]";

    // If there are no rows, render a table header + single row message so layout is consistent
    if (!items || items.length === 0) {
        const headerCount = columns.length;
        const message = loading ? "Memuat data..." : "Tidak ada data";
        return (
            <div className="overflow-x-auto bg-white">
                <table className="min-w-full">
                    <thead className={headerClassName}>
                        <tr>
                            {columns.map((c, idx) => (
                                <th
                                    key={idx}
                                    className={`px-4 py-3 text-left text-xs font-medium tracking-wider ${c.className || ""}`}
                                    style={{ width: c.width || undefined }}
                                >
                                    {c.header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td colSpan={headerCount} className="py-6 text-center text-sm text-gray-600">
                                {message}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        );
    }

    return (
        <div>
            <Table columns={columns} data={items} headerClassName={headerClassName} rowKey={(r) => r.id} />

            {/* Info modal */}
            <ModalWrapper isOpen={!!selectedItem} onClose={() => setSelectedItem(null)} title="Info Item" size="md" footer={<div className="flex justify-end"><Button variant="neutral" size="md" onClick={() => setSelectedItem(null)}>Close</Button></div>}>
                {selectedItem && <ShowInfoItemModalContent item={selectedItem} />}
            </ModalWrapper>

            {/* Edit modal */}
            <ModalWrapper 
                isOpen={!!editingItem} 
                onClose={() => setEditingItem(null)} 
                title="Edit Item" 
                size="md" 
                footer={
                    <div className="flex justify-between">
                        <Button variant="neutral" onClick={() => setEditingItem(null)}>Cancel</Button>
                        <Button variant="primary" icon={<Save/>} onClick={handleSaveClick} disabled={isSavingEdit}>
                            {isSavingEdit ? "Saving..." : "Save changes"}
                        </Button>
                    </div>
                }
            >
                {editingItem && <EditItemModalContent ref={editRef} item={editingItem} onSave={onSaveEdit} onClose={() => setEditingItem(null)} />}
            </ModalWrapper>

            {/* Delete modal */}
            <ModalWrapper 
                isOpen={!!deletingItem} 
                onClose={() => setDeletingItem(null)} 
                title="Delete Item" 
                size="sm" 
                position="top-center" 
                footer={
                <div className="flex justify-end items-center gap-3">
                    <Button 
                        variant="neutral" 
                        size="md" 
                        onClick={() => setDeletingItem(null)}
                        disabled={performingAction}
                    >
                        Cancel
                    </Button>
                    <Button 
                        variant="danger" 
                        size="md" 
                        onClick={performDelete}
                        disabled={performingAction}
                    >
                        {performingAction ? "Deleting..." : "Delete"}
                    </Button>
                </div>}
            >
                {deletingItem && <ModalDangerContent message={`Are you sure you want to delete "${deletingItem.item_name ?? deletingItem.name}"?`} details="This action cannot be undone." />}
            </ModalWrapper>
        </div>
    );
}
