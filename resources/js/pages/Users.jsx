import React, { useMemo, useState, useEffect, useRef } from "react";
import { useAuth } from "../auth";
import { Plus, Save, Info as InfoIcon } from "lucide-react";
import Button from "../components/Buttons";
import Input from "../components/Input";
import Paginations from "../components/Paginations";
import UsersTableContent from "../components/table-contents/UsersTableContent";
import { getUsers } from "../services/dataService";

import ModalWrapper from "../layouts/ModalWrapper";
import AddUserModalContent from "../components/modal-contents/user-management-modal-content/AddUserModalContent";
import EditInfoUserModalContent from "../components/modal-contents/user-management-modal-content/EditInfoUserModalContent";
import ShowInfoUserModalContent from "../components/modal-contents/user-management-modal-content/ShowInfoUserModalContent";
import ModalDangerContent from "../components/modal-contents/ModalDangerContent";

import Swal from "sweetalert2";

import { fetchUsers, createUser, updateUser, deleteUser } from "../services/userManagement";


/**
 * Users Management page (admin) - API backed
 *
 * Requirements:
 * - services/userManagement.js implements fetchUsers/createUser/updateUser/deleteUser
 * - Modal components call `onSave(formValues)` and accept `initialData` for edit
 */

export default function Users() {
    const { user } = useAuth();

    // only admin allowed to access this page UI
    const isAdmin = user && user.role === "admin";

    // filters
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [perPage, setPerPage] = useState(5);
    const [page, setPage] = useState(1);

    // data from server
    const [users, setUsers] = useState([]);
    const [total, setTotal] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [loading, setLoading] = useState(false);

    // modals & refs
    const [showAdd, setShowAdd] = useState(false);
    const addRef = useRef(null);

    const [showEdit, setShowEdit] = useState(false);
    const [editUser, setEditUser] = useState(null);
    const editRef = useRef(null);

    const [showInfo, setShowInfo] = useState(false);
    const [infoUser, setInfoUser] = useState(null);

    const [deletingUser, setDeletingUser] = useState(null);
    const [performingAction, setPerformingAction] = useState(false);

    const [addState, setAddState] = useState("idle");
    const [editState, setEditState] = useState("idle");

    // debounce search input
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(t);
    }, [search]);

    // if filters change reset to page 1
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, perPage]);

    // load users from API
    const loadUsers = async (p = page, pp = perPage, q = debouncedSearch) => {
        setLoading(true);
        try {
            const res = await fetchUsers({ page: p, perPage: pp, q });
            // support both paginated object and plain array
            const fetched = res?.data ?? res ?? [];
            const serverTotal = res?.total ?? (Array.isArray(fetched) ? fetched.length : 0);
            const serverCurrent = res?.current_page ?? p;
            const serverLast = res?.last_page ?? Math.max(1, Math.ceil(serverTotal / pp));

            // ensure fetched is an array before filtering
            const arr = Array.isArray(fetched) ? fetched : (Array.isArray(res) ? res : (fetched.data ?? []));

            // filter out current logged-in user
            const filtered = arr.filter(u => String(u.id) !== String(user?.id));

            // if backend included the current user in serverTotal, subtract 1
            const includedCurrentInTotal = Array.isArray(arr) && arr.some(u => String(u.id) === String(user?.id));
            const adjustedTotal = Number(serverTotal) - (includedCurrentInTotal ? 1 : 0);

            // states
            setUsers(filtered);
            setTotal(Number(adjustedTotal));
            setCurrentPage(Number(serverCurrent));
            setLastPage(Number(serverLast));
        } catch (err) {
            console.error("fetchUsers error", err);
            Swal.fire({
                icon: "error",
                title: "Gagal memuat pengguna",
                text: err?.response?.data?.message || err.message || "Please try again",
            });
        } finally {
            setLoading(false);
        }
    };

    // auto-load when page/perPage/debouncedSearch change
    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!mounted) return;
            await loadUsers(page, perPage, debouncedSearch);
        })();
        return () => { mounted = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, perPage, debouncedSearch]);

    // handlers - modals
    const handleInfo = (u) => {
        setInfoUser(u);
        setShowInfo(true);
    };
    const handleCloseInfo = () => {
        setShowInfo(false);
        setInfoUser(null);
    };

    const handleOpenEdit = (u) => {
        setEditUser(u);
        setShowEdit(true);
    };
    const handleCloseEdit = () => {
        setShowEdit(false);
        setEditUser(null);
    };

    // Add user -> invoked by AddUserModalContent via onSave(formValues)
    const handleAdd = async (formValues) => {
        setPerformingAction(true);
        setAddState("saving");
        try {
            await createUser(formValues);
            // after create, show page 1 to ensure new user visible
            setPage(1);
            await loadUsers(1, perPage, debouncedSearch);

            // short 'saved' state so user sees success text on button
            setAddState("saved");
            await new Promise((r) => setTimeout(r, 500));

            setShowAdd(false);
            Swal.fire({
                icon: "success",
                title: "Berhasil",
                text: `User "${formValues.name}" berhasil ditambahkan.`,
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (err) {
            console.error("createUser error", err);
            const message = err?.response?.data?.message || err.message || "Failed to add user";
            if (err?.response?.data?.errors) {
                // show first validation error if present
                const errs = err.response.data.errors;
                const first = (errs && Object.values(errs).flat()[0]) || message;
                Swal.fire({ icon: "error", title: "Gagal", text: first });
            } else {
                Swal.fire({ icon: "error", title: "Gagal", text: message });
            }
        } finally {
            setPerformingAction(false);
            setAddState("idle");
        }
    };

    // Save edit
    const handleSaveEdit = async (formValues) => {
        setPerformingAction(true);
        setEditState("saving");

        // normalisasi id & name baik saat formValues = FormData maupun object
        const isFormData = formValues instanceof FormData;
        const id = isFormData ? formValues.get('id') : formValues.id;
        const nameToShow = isFormData
            ? (formValues.get('name') ?? (formValues.get('email') ?? 'user'))
            : (formValues.name ?? formValues.email ?? 'user');

        try {
            await updateUser(id, formValues);
            await loadUsers(page, perPage, debouncedSearch);
            
            setEditState("saved");
            await new Promise((r) => setTimeout(r, 500));

            handleCloseEdit();

            Swal.fire({
                icon: "success",
                title: "Berhasil",
                text: `Informasi user "${nameToShow}" berhasil diubah.`,
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (err) {
            console.error("updateUser error", err);
            const message = err?.response?.data?.message || err.message || "Failed to update user";
            if (err?.response?.data?.errors) {
                const errs = err.response.data.errors;
                const first = (errs && Object.values(errs).flat()[0]) || message;
                Swal.fire({ icon: "error", title: "Gagal", text: first });
            } else {
                Swal.fire({ icon: "error", title: "Gagal", text: message });
            }
        } finally {
            setPerformingAction(false);
            setEditState("idle");
        }
    };

    // delete flow (modal already shows when deletingUser set)
    const handleDelete = (u) => {
        setDeletingUser(u);
    };
    const cancelDelete = () => setDeletingUser(null);

    const performDelete = async () => {
        if (!deletingUser) return;
        setPerformingAction(true);
        try {
            await deleteUser(deletingUser.id);
            // After delete: try reload same page; if page now empty and page>1 go to previous page
            const maybeReload = async () => {
                await loadUsers(page, perPage, debouncedSearch);
                // if current page is now > lastPage (deleted last in last page), adjust
                if (page > lastPage && lastPage > 1) {
                    setPage(lastPage - 1);
                    await loadUsers(lastPage - 1, perPage, debouncedSearch);
                }
            };
            await maybeReload();
            Swal.fire({
                icon: "success",
                title: "Delete User",
                text: `User "${deletingUser.name}" successfully deleted.`,
                timer: 1500,
                showConfirmButton: false,
            });
            setDeletingUser(null);
        } catch (err) {
            console.error("deleteUser error", err);
            Swal.fire({ icon: "error", title: "Error", text: err?.response?.data?.message || err.message || "Failed to delete" });
        } finally {
            setPerformingAction(false);
        }
    };

    // compute values for table/pagination
    const totalPages = Math.max(1, Math.ceil((total || 0) / perPage));
    const safeCurrentPage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (safeCurrentPage - 1) * perPage;

    // guard: show message if not admin
    if (!isAdmin) {
        return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Users Management</h1>
            <div className="bg-white p-6 rounded shadow">
                <div className="text-sm text-gray-700">Halaman ini hanya dapat diakses oleh admin.</div>
            </div>
        </div>
        );
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold">Users Management</h1>
            </div>

            {/* Toolbar: Search + per-page */}
            <div className="space-y-6 mt-5">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Button icon={<Plus />} variant="primary" size="md" onClick={() => setShowAdd(true)}>
                            Add New User
                        </Button>
                    </div>

                    <div className="flex items-center gap-3">
                        <div style={{ minWidth: 320 }}>
                            <Input 
                                label="Search" 
                                type="text" 
                                id="searchUsers" 
                                value={search} 
                                onChange={(e) => setSearch(e.target.value)} 
                                placeholder="Search by name, email or role..." 
                            />
                        </div>

                        <div style={{ minWidth: 70 }}>
                            <Input
                                label="Show"
                                type="select"
                                id="perPageUsers"
                                value={perPage}
                                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                                options={[5, 8, 10, 25].map((v) => ({ value: v, label: v }))}
                            />
                        </div>
                        <div className="text-sm text-gray-600">Total users: <span className="font-medium">{users.length}</span></div>
                    </div>
                </div>
                {/* Table */}
                <div>
                    <UsersTableContent
                        currentUser={user}
                        users={users}
                        startIndex={startIdx}
                        onInfo={handleInfo}
                        onEdit={handleOpenEdit}
                        onDelete={handleDelete}
                        headerClassName="bg-[var(--color-neutral)] !text-[var(--color-text)]"
                        loading={loading}
                    />

                    <div className="mt-4">
                    <Paginations
                        total={total}
                        currentPage={currentPage}
                        perPage={perPage}
                        onPageChange={(p) => setPage(p)}
                        showPerPageControl={false}
                        perPageOptions={[5, 8, 10, 25]}
                        showPageNumbers={true}
                    />
                    </div>
                </div>
            </div>


            {/* Info Modal */}
            {showInfo && infoUser && (
                <ModalWrapper
                        isOpen={showInfo}
                        onClose={handleCloseInfo}
                        title="User Info"
                        size="sm"
                        footer={
                        <div className="flex justify-end">
                            <Button 
                                variant="neutral"
                                size="md"
                                onClick={handleCloseInfo}
                            >
                                Close
                            </Button>
                        </div>
                    }
                >
                    <ShowInfoUserModalContent user={infoUser} onClose={handleCloseInfo} />
                </ModalWrapper>
            )}

            {/* Add modal */}
            <ModalWrapper
                isOpen={showAdd}
                onClose={() => { setShowAdd(false); setAddState("idle"); }}
                title="Add New User"
                size="md"
                footer={
                    <div className="flex justify-between py-1">
                        <Button 
                            variant="neutral" 
                            size="md"
                            onClick={() => { setShowAdd(false); setAddState("idle"); }}
                            disabled={addState === "saving"}
                        >
                            Cancel
                        </Button>
                        <Button 
                            variant="primary" 
                            size="md"
                            icon={<Save/>}
                            onClick={() => addRef.current?.submit?.()}
                            disabled={addState === "saving" || performingAction}
                        >
                            {addState === "saving" ? "Saving..." : addState === "saved" ? "Saved" : "Save"}
                        </Button>
                    </div>
                }
            >
                <AddUserModalContent ref={addRef} onSave={handleAdd} onClose={() => { setShowAdd(false); setAddState("idle"); }} />
            </ModalWrapper>

            {/* Edit modal */}
            <ModalWrapper
                isOpen={showEdit}
                onClose={handleCloseEdit}
                title="Edit User"
                size="md"
                footer={
                    <div className="flex justify-between py-1">
                        <Button variant="neutral" size="md" onClick={handleCloseEdit} disabled={editState === "saving"}>Cancel</Button>
                        <Button
                            variant="primary"
                            size="md"
                            icon={<Save/>}
                            onClick={() => editRef.current?.submit?.()}
                            disabled={editState === "saving" || performingAction}
                        >
                            {editState === "saving" ? "Saving..." : editState === "saved" ? "Saved" : "Save"}
                        </Button>
                    </div>
                }
            >
                <EditInfoUserModalContent
                    ref={editRef}
                    initialData={editUser}
                    onSave={handleSaveEdit}
                    onClose={handleCloseEdit}
                />
            </ModalWrapper>

            {/* Delete confirmation modal (danger) */}
            <ModalWrapper
                isOpen={!!deletingUser}
                onClose={() => setDeletingUser(null)}
                title="Delete User"
                size="sm"
                position="top-center"
                footer={
                    <div className="flex justify-end items-center gap-3">
                        <Button variant="neutral" size="md" onClick={cancelDelete}>Cancel</Button>
                        <Button
                            variant="danger"
                            size="md"
                            onClick={performDelete}
                            disabled={performingAction}
                        >
                            {performingAction ? (
                                <div className="flex items-center gap-2">
                                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                    Deleting...
                                </div>
                            ) : (
                                "Delete"
                            )}
                        </Button>
                    </div>
                }
            >
                {deletingUser && (
                    <ModalDangerContent
                    message={`Are you sure you want to delete "${deletingUser.name}"? This action cannot be undone.`}
                    details="All transactions and history referencing this item will remain, but the item will be removed from catalog view."
                    />
                )}
            </ModalWrapper>
        </div>
    );
}
