import React, { useMemo, useState, useEffect, useRef } from "react";
import { useAuth } from "../auth";
import { Download, Plus, Eraser, Save, FolderDown } from 'lucide-react';
import Button from "../components/Buttons";
import OutgoingTableContent from "../components/table-contents/OutgoingTableContent";
import Paginations from "../components/Paginations";
import Input from "../components/Input";
import { fetchAllItems } from "../services/item";

import ModalWrapper from "../layouts/ModalWrapper";
import AddOutgoingModalContent from "../components/modal-contents/outgoing-modal-contents/AddOutgoingModalContent";
import ShowOutAttachmentModalContent from "../components/modal-contents/outgoing-modal-contents/ShowOutAttachmentModalContent";
import EditOutgoingModalContent from "../components/modal-contents/outgoing-modal-contents/EditOutgoingModalContent";
import ModalDangerContent from "../components/modal-contents/ModalDangerContent";
import ExportTransactionModalContent from "../components/modal-contents/ExportTransactionModalContent";
import Swal from "sweetalert2";

import { 
  fetchOutgoingTransactions, 
  createOutgoingTransaction, 
  fetchItems, 
  updateOutgoingTransaction, 
  deleteOutgoingTransaction,
  exportOutgoingTransactions
 } from "../services/outgoingTransaction";


function presetToRange(key) {
    const now = new Date();
    const startOfDay = (d) => { d.setHours(0,0,0,0); return d; };
    const endOfDay = (d) => { d.setHours(23,59,59,999); return d; };

    if (!key || key === "all") return { from: null, to: null };
    if (key === "today") return { from: startOfDay(new Date()), to: endOfDay(new Date()) };
    if (key === "last7") return { from: startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)), to: endOfDay(new Date()) };
    if (key === "thisMonth") return { from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
    if (key === "thisYear") return { from: startOfDay(new Date(now.getFullYear(), 0, 1)), to: endOfDay(new Date(now.getFullYear(), 11, 31)) };
    return { from: null, to: null };
}

export default function Outgoing() {
  const { user } = useAuth();

  // server-driven state
  const [outgoingTransactions, setOutgoingTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);

  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);

  // modals and refs
  const [showAddOutgoing, setShowAddOutgoing] = useState(false);
  const addOutgoingRef = useRef(null);
  const [addSaving, setAddSaving] = useState(false);

  const [showAttOutgoing, setShowAttOutgoing] = useState(false);
  const [outAttList, setOutAttList] = useState([]);
  const [outAttInitialIndex, setOutAttInitialIndex] = useState(0);

  const [showEditOutgoing, setShowEditOutgoing] = useState(false);
  const [editOutTx, setEditOutTx] = useState(null);
  const editOutRef = useRef(null);
  const [editSaving, setEditSaving] = useState(false);

  const [deletingOutgoingTransaction, setDeletingOutgoingTransaction] = useState(null);
  const [deleteSaving, setDeleteSaving] = useState(false);

  const [showExportOutgoing, setShowExportOutgoing] = useState(false);
  const exportOutRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  // filters & pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedItem, setSelectedItem] = useState("");
  const [preset, setPreset] = useState("all");
  const [perPage, setPerPage] = useState(5);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setPage(1); }, [debouncedSearch, selectedYear, selectedItem, preset, perPage]);

  const { from: presetFrom, to: presetTo } = useMemo(() => presetToRange(preset), [preset]);

  // ---------------------------
  // fetch outgoing transactions
  // ---------------------------
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingTransactions(true);
      try {
        const resp = await fetchOutgoingTransactions({ per_page: 1000 });
        const payload = resp?.data ?? resp;
        const raw = Array.isArray(payload) ? payload : (payload?.data ?? []);
        if (!mounted) return;

        const arr = raw.map(tx => ({
          ...tx,
          code: tx.out_code ?? tx.code ?? tx.id,
          itemSku: tx.item?.sku ?? tx.item_sku ?? "",
          itemName: tx.item?.item_name ?? tx.item?.name ?? "",
          quantity: tx.out_quantity ?? tx.quantity ?? 0,
          createdById: tx.created_by ?? (tx.creator?.id ?? null),
          createdByName: tx.creator?.name ?? (tx.created_by_name ?? null),
          attachments: (tx.attachments || []).map(a => ({ ...a, url: a.url ?? (a.file_path ? `/storage/${a.file_path}` : '') })),
        }));
        setOutgoingTransactions(arr);
      } catch (err) {
        console.error("fetchOutgoingTransactions error:", err);
        Swal.fire({ icon: "error", title: "Gagal memuat data", text: err?.response?.data?.message || err.message || "Please try again" });
      } finally {
        if (mounted) setLoadingTransactions(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // ---------------------------
  // fetch items for dropdown
  // ---------------------------
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingItems(true);
      try {
        // fetchAllItems will iterate pages and return full array
        const arr = await fetchAllItems({ perPage: 500 });
        if (!mounted) return;
        const rawItems = Array.isArray(arr) ? arr : (arr?.data ?? []);
        const normalized = rawItems.map(it => ({
          ...it,
          sku: it.sku ?? it.item_sku ?? it.code ?? String(it.id ?? ''),
          name: it.name ?? it.item_name ?? it.title ?? '',
        }));
        setItems(normalized);
      } catch (err) {
        console.error("fetchAllItems error:", err);
        setItems([]);
      } finally {
        if (mounted) setLoadingItems(false);
      }
    })();
    return () => { mounted = false; };
  }, []);


  // derived options
  const itemOptions = useMemo(() => {
    const s = new Set();
    outgoingTransactions.forEach((tx) => { if (tx.itemName) s.add(tx.itemName); });
    return Array.from(s).sort();
  }, [outgoingTransactions]);

  const years = useMemo(() => {
    const set = new Set();
    outgoingTransactions.forEach((t) => { if (!t.date) return; const y = new Date(t.date).getFullYear(); set.add(y); });
    const arr = Array.from(set).sort((a,b) => a - b);
    const curr = new Date().getFullYear();
    if (!arr.includes(curr)) arr.push(curr);
    arr.sort((a,b)=>a-b);
    return arr;
  }, [outgoingTransactions]);

  // role-based
  const visibleByRole = useMemo(() => {
    if (!user || !user.role) return [];
    if (user.role === "admin" || user.role === "manager") return outgoingTransactions;
    return outgoingTransactions.filter((tx) => tx.createdById === user.id);
  }, [outgoingTransactions, user]);

  // filters
  const filtered = useMemo(() => {
    const q = (debouncedSearch || "").toLowerCase();
    return visibleByRole.filter((tx) => {
      if (presetFrom && presetTo) {
        const d = new Date(tx.date);
        if (!(d >= presetFrom && d <= presetTo)) return false;
      } else {
        if (selectedYear) {
          const d = new Date(tx.date);
          if (d.getFullYear() !== Number(selectedYear)) return false;
        }
      }
      if (selectedItem) {
        if (!tx.itemName || tx.itemName !== selectedItem) return false;
      }
      if (q) {
        const hay = `${tx.code || ""} ${tx.itemName || ""} ${tx.itemSku || ""} ${tx.notes || ""} ${tx.createdByName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a,b) => new Date(b.date) - new Date(a.date));
  }, [visibleByRole, presetFrom, presetTo, selectedYear, selectedItem, debouncedSearch]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (currentPage - 1) * perPage;
  const paginated = useMemo(() => filtered.slice(startIdx, startIdx + perPage), [filtered, startIdx, perPage]);

  const clearFilters = () => {
    setSearch("");
    setSelectedItem("");
    setSelectedYear(new Date().getFullYear());
    setPreset("all");
    setPage(1);
  };

  // attachments modal
  const handleOpenOutAttachments = (tx, initialIndex = 0) => {
    const a = Array.isArray(tx.attachments) ? tx.attachments : [];
    setOutAttList(a);
    setOutAttInitialIndex(initialIndex || 0);
    setShowAttOutgoing(true);
  };
  const handleCloseOutAttachments = () => { setShowAttOutgoing(false); setOutAttList([]); setOutAttInitialIndex(0); };

  // edit modal open
  const handleOpenOutEdit = (tx) => { setEditOutTx(tx); setShowEditOutgoing(true); };
  const handleCloseOutEdit = () => { setShowEditOutgoing(false); setEditOutTx(null); };

  // --- CREATE (Add) handler: kept similar to before, using createOutgoingTransaction ---
  const handleAddOutgoing = async (payloadFromChild) => {
    if (!payloadFromChild) return;
    setAddSaving(true);
    try {
      const item = items.find(it => (it.sku && String(it.sku) === String(payloadFromChild.itemSku)) || (it.id && String(it.id) === String(payloadFromChild.itemSku)));
      if (!item) throw new Error("Item not found for selected SKU.");

      const fd = new FormData();
      fd.append('out_code', payloadFromChild.code || '');
      fd.append('date', payloadFromChild.date || '');
      fd.append('item_id', item.id);
      fd.append('out_quantity', payloadFromChild.quantity);
      if (payloadFromChild.notes) fd.append('notes', payloadFromChild.notes);
      if (Array.isArray(payloadFromChild.attachments)) {
        payloadFromChild.attachments.forEach((f) => fd.append('attachments[]', f));
      }

      const res = await createOutgoingTransaction(fd);
      const created = res.data ?? res;
      const normalized = {
        ...created,
        id: created.id,
        code: created.out_code ?? created.code ?? created.id,
        date: created.date ?? created.created_at ?? new Date().toISOString(),
        itemSku: created.item?.sku ?? (item.sku),
        itemName: created.item?.item_name ?? created.item?.name ?? (item.name ?? ''),
        quantity: created.out_quantity ?? created.quantity ?? payloadFromChild.quantity,
        createdById: created.created_by ?? (created.creator?.id ?? null),
        createdByName: created.creator?.name ?? (created.created_by_name ?? (user?.name ?? '')),
        attachments: (created.attachments || []).map(a => ({ ...a, url: a.url ?? (a.file_path ? `/storage/${a.file_path}` : '') })),
      };

      setOutgoingTransactions(prev => [normalized, ...prev]);
      setShowAddOutgoing(false);
      await Swal.fire({ icon: "success", title: "Berhasil", text: `Transaksi keluar "${normalized.code}" berhasil ditambahkan.`, timer: 1400, showConfirmButton: false });
    } catch (err) {
      console.error("create outgoing error:", err);
      Swal.fire({ icon: "error", title: "Gagal", text: err?.response?.data?.message || err.message || "Failed to create outgoing transaction" });
    } finally {
      setAddSaving(false);
    }
  };

  // --- UPDATE (Edit) handler ---
  const handleUpdateOutgoing = async (payloadFromChild) => {
    if (!payloadFromChild) return;
    setEditSaving(true);
    try {
      const item = items.find(it =>
        (it.sku && String(it.sku) === String(payloadFromChild.itemSku)) ||
        (it.id && String(it.id) === String(payloadFromChild.itemSku)) ||
        (it.name && String(it.name) === String(payloadFromChild.itemSku))
      );
      if (!item) throw new Error("Item not found for selected SKU.");

      const fd = new FormData();
      fd.append('out_code', payloadFromChild.code ?? '');
      fd.append('date', payloadFromChild.date ?? '');
      fd.append('item_id', item.id);
      fd.append('out_quantity', payloadFromChild.quantity);
      if (payloadFromChild.notes !== undefined) fd.append('notes', payloadFromChild.notes);

      // attachments removed: array of db ids
      if (Array.isArray(payloadFromChild.attachmentsRemoved)) {
        payloadFromChild.attachmentsRemoved.forEach(id => fd.append('attachments_removed[]', id));
      }

      // attachmentsNew: File[]
      if (Array.isArray(payloadFromChild.attachmentsNew)) {
        payloadFromChild.attachmentsNew.forEach(f => fd.append('attachments_new[]', f));
      }

      // use updateOutgoingTransaction helper
      const res = await updateOutgoingTransaction(payloadFromChild.id, fd);
      const updated = res.data ?? res;

      const normalized = {
        ...updated,
        id: updated.id,
        code: updated.out_code ?? updated.code ?? updated.id,
        date: updated.date ?? updated.created_at ?? new Date().toISOString(),
        itemSku: updated.item?.sku ?? (item.sku),
        itemName: updated.item?.item_name ?? updated.item?.name ?? (item.name ?? ''),
        quantity: updated.out_quantity ?? updated.quantity ?? payloadFromChild.quantity,
        createdById: updated.created_by ?? (updated.creator?.id ?? null),
        createdByName: updated.creator?.name ?? (updated.created_by_name ?? (user?.name ?? '')),
        attachments: (updated.attachments || []).map(a => ({ ...a, url: a.url ?? (a.file_path ? `/storage/${a.file_path}` : '') })),
      };

      setOutgoingTransactions(prev => prev.map(t => (String(t.id) === String(normalized.id) ? normalized : t)));

      setShowEditOutgoing(false);
      await Swal.fire({ icon: "success", title: "Berhasil", text: `Transaksi "${normalized.code}" berhasil diubah.`, timer: 1400, showConfirmButton: false });
    } catch (err) {
      console.error("update outgoing error:", err);
      Swal.fire({ icon: "error", title: "Gagal", text: err?.response?.data?.message || err.message || "Failed to update outgoing transaction" });
    } finally {
      setEditSaving(false);
    }
  };

    // --- DELETE ---
    const handleDeleteOutgoing = (tx) => { setDeletingOutgoingTransaction(tx); };
    const cancelDeleteOutgoing = () => setDeletingOutgoingTransaction(null);
    const performDeleteOutgoing = async () => {
        if (!deletingOutgoingTransaction) return;
        setDeleteSaving(true);
        try {
            await deleteOutgoingTransaction(deletingOutgoingTransaction.id);
            setOutgoingTransactions(prev => prev.filter((t) => String(t.id) !== String(deletingOutgoingTransaction.id)));
            setDeletingOutgoingTransaction(null);
            await Swal.fire({ icon: "success", title: "Terhapus", text: `Transaksi "${deletingOutgoingTransaction.code ?? deletingOutgoingTransaction.id}" berhasil dihapus.`, timer: 1500, showConfirmButton: false });
        } catch (err) {
            console.error("delete outgoing error:", err);
            Swal.fire({ icon: "error", title: "Gagal", text: err?.response?.data?.message || err.message || "Failed to delete" });
        } finally {
            setDeleteSaving(false);
        }
    };


    return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Outgoing Transaction</h1>

            {(() => {
            const isPrivileged = ["admin", "manager"].includes(user?.role);
            return (
                <div className="space-y-5">
                    <div className="flex gap-5 justify-end mt-8">
                        <Button icon={<Plus />} variant="primary" size="md"  onClick={() => setShowAddOutgoing(true)}>Add New Transaction</Button>
                        {isPrivileged && (<Button icon={<Download />} variant="secondary" size="md" onClick={() => setShowExportOutgoing(true)}>Export Report</Button>)}
                    </div>

                    <div className="bg-white p-5 rounded-xl shadow mb-4">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-center gap-6">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                            <div style={{ minWidth: "auto" }}>
                                <Input label="Search" type="text" id="searchOutgoing" placeholder="Search code, item, notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
                            </div>

                            <div style={{ minWidth: "auto" }}>
                                <Input label="Item" type="select" id="filterItem" value={selectedItem} onChange={(e) => setSelectedItem(e.target.value)} options={[{ value: "", label: "-- All Items --" }, ...itemOptions.map(n => ({ value: n, label: n }))]} />
                            </div>

                            <div style={{ minWidth: "auto" }}>
                                <Input label="Year" type="select" id="filterYear" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} options={[{ value: "", label: "-- All Years --" }, ...years.map(y => ({ value: y, label: y }))]} disabled={preset !== "all"} />
                            </div>

                            <div style={{ minWidth: "auto" }}>
                                <Input label="Quick Preset" type="select" id="presetSelect" value={preset} onChange={(e) => setPreset(e.target.value)} options={[{ value: "all", label: "All" },{ value: "today", label: "Today" },{ value: "last7", label: "Last 7 days" },{ value: "thisMonth", label: "This Month" },{ value: "thisYear", label: "This Year" }]} />
                            </div>

                            <div style={{ minWidth: "auto" }}>
                                <Input label="Show" type="select" id="perPage" value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} options={[5, 10, 25, 50].map((v) => ({ value: v, label: v }))} />
                            </div>
                        </div>

                        <div className="self-end">
                            <Button icon={<Eraser />} iconOnly ariaLabel="Clear" variant="neutral" size="md" onClick={clearFilters} />
                        </div>
                        </div>
                    </div>

                    <div>
                        <OutgoingTableContent
                            user={user}
                            transactions={paginated}
                            startIndex={startIdx}
                            loading={loadingTransactions}
                            onInfo={(tx) => handleOpenOutAttachments(tx, 0)}
                            onEdit={handleOpenOutEdit}
                            onDelete={handleDeleteOutgoing}
                        />

                        <div className="mt-4">
                            <Paginations total={total} currentPage={currentPage} perPage={perPage} onPageChange={(p) => setPage(p)} showPerPageControl={false} perPageOptions={[5, 10, 25, 50]} showPageNumbers={true} />
                        </div>
                    </div>
                </div>
            );
            })()}

            {/* modal add */}
            {showAddOutgoing && (
                <ModalWrapper
                isOpen={showAddOutgoing}
                onClose={() => setShowAddOutgoing(false)}
                title="Add Outgoing Transaction"
                size="lg"
                footer={
                    <div className="flex justify-between py-1">
                        <Button variant="neutral" size="md" onClick={() => setShowAddOutgoing(false)} disabled={addSaving}>Cancel</Button>
                        <Button variant="primary" size="md" icon={<Save />} onClick={async () => {
                            if (!addOutgoingRef.current?.submit) return;
                            // child returns payload (including File objects)
                            const payload = await addOutgoingRef.current.submit();
                            if (!payload) return;
                            await handleAddOutgoing(payload);
                        }} disabled={addSaving}>{addSaving ? "Saving..." : "Save Transaction"}</Button>
                    </div>
                }
                >
                <AddOutgoingModalContent
                    ref={addOutgoingRef}
                    items={items}
                    currentUser={user}
                    onClose={() => setShowAddOutgoing(false)}
                />
                </ModalWrapper>
            )}

            {/* modal show attachments */}
            {showAttOutgoing && (
                <ModalWrapper
                isOpen={showAttOutgoing}
                onClose={handleCloseOutAttachments}
                title="Attachments"
                size="md"
                footer={<div className="mt-4 flex justify-end"><Button variant="neutral" size="md" onClick={handleCloseOutAttachments}>Close</Button></div>}
                >
                <ShowOutAttachmentModalContent attachments={outAttList} initialIndex={outAttInitialIndex} />
                </ModalWrapper>
            )}

            {/* Edit modal */}
            {showEditOutgoing && editOutTx && (
                <ModalWrapper
                    isOpen={showEditOutgoing}
                    onClose={handleCloseOutEdit}
                    title="Edit Outgoing Transaction"
                    size="md"
                    footer={
                        <div className="flex justify-between py-1">
                            <Button variant="neutral" size="md" onClick={handleCloseOutEdit}>Cancel</Button>
                            <Button variant="primary" size="md" icon={<Save />} onClick={async () => {
                                if (!editOutRef.current?.submit) return;
                                const payload = await editOutRef.current.submit();
                                if (!payload) return;
                                await handleUpdateOutgoing(payload);
                            }} disabled={editSaving}>{editSaving ? "Saving..." : "Save Changes"}</Button>
                        </div>
                    }
                >
                    <EditOutgoingModalContent ref={editOutRef} initialData={editOutTx} items={items} onSave={() => {}} onClose={handleCloseOutEdit} />
                </ModalWrapper>
            )}

            {/* Delete confirm */}
            <ModalWrapper isOpen={!!deletingOutgoingTransaction} onClose={cancelDeleteOutgoing} title="Delete Transaction" size="sm" position="top-center"
                footer={
                    <div className="flex justify-end items-center gap-3">
                        <Button variant="neutral" size="md" onClick={cancelDeleteOutgoing} disabled={deleteSaving}>Cancel</Button>
                        <Button variant="danger" size="md" onClick={performDeleteOutgoing} disabled={deleteSaving}>
                            {deleteSaving ? "Deleting..." : "Delete"}
                        </Button>
                    </div>
                }
            >
                {deletingOutgoingTransaction && (
                    <ModalDangerContent
                        message={`Are you sure you want to delete transaction "${deletingOutgoingTransaction.code ?? deletingOutgoingTransaction.id}"? This action cannot be undone.`}
                        details={`Deleting this record will remove it from the transactions list.`}
                    />
                )}
            </ModalWrapper>

            {/* export modal */}
            {showExportOutgoing && (
                <ModalWrapper 
                  isOpen={showExportOutgoing} 
                  onClose={() => setShowExportOutgoing(false)} 
                  title="Export Outgoing Report" 
                  size="sm" 
                  position="top-center"
                  footer={
                    <div className="flex justify-end items-center gap-3">
                      <Button tton variant="neutral" size="md" onClick={() => setShowExportOutgoing(false)}>Cancel</Button>
                      <Button
                        variant="secondary"
                        size="md"
                        icon={<FolderDown/>}
                        onClick={async () => {
                          // validate modal fields via ref
                          const v = exportOutRef.current?.validate?.();
                          if (v && v.ok === false) {
                            await Swal.fire({ icon: "error", title: "Validation", text: v.message || "Please complete the form.", confirmButtonColor: "#dc2626" });
                            return;
                          }

                          const vals = exportOutRef.current?.getValues?.() || {};
                          const selectedYear = vals.year || '';
                          const selectedMonth = vals.month || '';
                          const selectedItem = vals.itemId || ''; // adapt if your modal exposes itemId

                          // prepare params (match backend param names)
                          const params = {};
                          if (selectedYear) params.year = selectedYear;
                          if (selectedMonth) params.month = selectedMonth;
                          if (selectedItem) params.item_id = selectedItem;
                          if (debouncedSearch) params.q = debouncedSearch; // optional filter

                          try {
                            setExporting(true);

                            // call export API -> returns axios response with blob
                            const res = await exportOutgoingTransactions(params);

                            // derive filename from header if present
                            let filename = 'outgoing-report.xlsx';
                            const cd = res.headers?.['content-disposition'];
                            if (cd) {
                              const m = cd.match(/filename\*=UTF-8''(.+)$|filename="(.+)"|filename=(.+)/);
                              if (m) filename = decodeURIComponent((m[1]||m[2]||m[3]).replace(/(^"|"$)/g, ''));
                            }

                            // download blob
                            const url = window.URL.createObjectURL(new Blob([res.data]));
                            const link = document.createElement('a');
                            link.href = url;
                            link.setAttribute('download', filename);
                            document.body.appendChild(link);
                            link.click();
                            link.remove();
                            window.URL.revokeObjectURL(url);

                            // show success popup and close modal together
                            await Swal.fire({ icon: "success", title: "Export berhasil", text: "File siap diunduh.", timer: 1500, showConfirmButton: false });
                            setShowExportOutgoing(false);
                          } catch (err) {
                            console.error("export error:", err);
                            // if server returned JSON error inside blob, try to read it
                            if (err?.response?.data) {
                              try {
                                const reader = new FileReader();
                                reader.onload = function() {
                                  try {
                                    const json = JSON.parse(reader.result);
                                    Swal.fire({ icon: "error", title: "Error", text: json.message || 'Export failed' });
                                  } catch {
                                    Swal.fire({ icon: "error", title: "Error", text: 'Export failed' });
                                  }
                                };
                                reader.readAsText(err.response.data);
                              } catch {
                                Swal.fire({ icon: "error", title: "Error", text: err?.message || 'Export failed' });
                              }
                            } else {
                              Swal.fire({ icon: "error", title: "Error", text: err?.message || 'Export failed' });
                            }
                          } finally {
                            setExporting(false);
                          }
                        }}
                        disabled={exporting}
                      >
                        {exporting ? 'Exporting...' : 'Export'}
                      </Button>
                    </div>
                  }
                >
                    <ExportTransactionModalContent ref={exportOutRef} transactions={outgoingTransactions} />
                </ModalWrapper>
            )}
        </div>
    );
}
