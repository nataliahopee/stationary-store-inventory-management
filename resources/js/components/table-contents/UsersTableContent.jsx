import React, { useState } from "react";
import Table from "../Table";
import Button from "../Buttons";
import { Info, SquarePen, Trash2 } from "lucide-react";
import Swal from "sweetalert2";

/**
 * UsersTableContent
 *
 * Props:
 * - currentUser
 * - users: array (paginated slice)
 * - startIndex: number (0-based)
 * - onInfo(user), onEdit(user), onDelete(user)
 * - headerClassName
 * - loading: boolean (optional) -> if true show "Memuat data..."
 */

function getAvatarUrl(avatarPath) {
    if (!avatarPath) return null;

    // already absolute URL
    if (/^https?:\/\//i.test(avatarPath)) return avatarPath;

    // remove leading slashes to normalise
    const p = String(avatarPath).replace(/^\/+/, "");

    // if already includes 'storage/' prefix -> origin + / + p
    if (p.startsWith("storage/")) {
        return `${window.location.origin}/${p}`;
    }

    // if path starts with 'avatars/' or 'images/' etc -> assume stored in storage/app/public/
    // accessible via /storage/<path>
    return `${window.location.origin}/storage/${p}`;
}

function Avatar({ avatar, name, size = 40 }) {
    const [imgOk, setImgOk] = useState(true);

    const url = getAvatarUrl(avatar);

    const initials = (name || "")
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    // If there's no url or image previously failed, show initials fallback
    if (!url || !imgOk) {
        return (
            <div
                style={{ width: size, height: size }}
                className="rounded-full overflow-hidden bg-gray-100 flex items-center justify-center"
            >
                <span className="text-sm text-gray-500">{initials}</span>
            </div>
        );
    }

    return (
        <div
            style={{ width: size, height: size }}
            className="rounded-full overflow-hidden bg-gray-100 flex items-center justify-center"
        >
            <img
                src={url}
                alt={name}
                className="object-cover w-full h-full block"
                onError={() => setImgOk(false)}
            />
        </div>
    );
}

export default function UsersTableContent({
    currentUser,
    users = [],
    startIndex = 0,
    onInfo = null,
    onEdit = null,
    onDelete = null,
    headerClassName="bg-blue-600 text-white",
    loading = false,
}) {
    // prepare rows with numbering
    const rows = Array.isArray(users) ? users.map((u, i) => ({ __no: startIndex + i + 1, ...u })) : [];

    const handleInfo = (u) => {
        if (typeof onInfo === "function") return onInfo(u);
        Swal.fire({ icon: "info", title: "Info user", text: u.name || "(no name)" });
    };

    const handleEdit = (u) => {
        if (typeof onEdit === "function") return onEdit(u);
        Swal.fire({ icon: "info", title: "Edit user", text: `(demo) Edit user: ${u.name}` });
    };

    const handleDelete = async (u) => {
        if (typeof onDelete === "function") return onDelete(u);
        const res = await Swal.fire({
            icon: "warning",
            title: "Delete user?",
            text: `Delete user "${u.name}"?`,
            showCancelButton: true,
            confirmButtonText: "Delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#dc2626",
        });
        if (res.isConfirmed) {
            Swal.fire({ icon: "success", title: "Deleted", text: `(demo) Deleted ${u.name}`, timer: 1200, showConfirmButton: false });
        }
    };

    // decide whether current user can edit/delete (usually admin)
    const canModify = currentUser && ["admin"].includes(currentUser.role);

    const columns = [
        { 
            header: "No", accessor: (row) => row.__no, 
            width: "64px", 
            className: "whitespace-nowrap text-sm text-center" },
        {
            header: "Name",
            accessor: (row) => (
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10">
                        <Avatar avatar={row.avatar} name={row.name} size={40} />
                    </div>
                    <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{row.name}</div>
                        <div className="text-xs text-gray-500 truncate">{row.username ?? ""}</div>
                    </div>
                </div>
            ),
        },
        { 
            header: "Email", 
            accessor: (row) => <div className="text-sm truncate">{row.email}</div>, 
            width: "240px",
            className: "text-center",
        },
        { 
            header: "Role", 
            accessor: (row) => <div className="text-sm capitalize">{row.role}</div>, 
            width: "120px",
            className: "text-center",
        },
        {
            header: "Status",
            accessor: (row) => {
                const isActive = typeof row.active === "boolean" ? row.active : (row.status === "active");
                return (
                <div>
                    {isActive ? (
                    <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800">Active</span>
                    ) : (
                    <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">Inactive</span>
                    )}
                </div>
                );
            },
            width: "120px",
            className: "text-center",
        },

        {
            header: "Action",
            accessor: (row) => {
                const infoBtn = (
                <Button
                    icon={<Info />}
                    iconOnly
                    ariaLabel={`Info ${row.name}`}
                    variant="info"
                    size="sm"
                    onClick={() => handleInfo(row)}
                />
                );

                const editBtn = (
                <Button
                    icon={<SquarePen />}
                    iconOnly
                    ariaLabel={`Edit ${row.name}`}
                    variant="warning"
                    size="sm"
                    onClick={() => handleEdit(row)}
                />
                );

                const deleteBtn = (
                <Button
                    icon={<Trash2 />}
                    iconOnly
                    ariaLabel={`Delete ${row.name}`}
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(row)}
                />
                );

                // wrapper flex yang men-center-kan ketiga tombol (horizontal + vertical)
                return (
                <div className="flex items-center justify-center gap-2">
                    {infoBtn}
                    {editBtn}
                    {deleteBtn}
                </div>
                );
            },
            width: "220px",
            // pastikan sel td memberi ruang dan text center (agar fallback juga center)
            className: "whitespace-nowrap text-center",
        },
    ];

        // if no rows: render a table header + single row message so layout is consistent
    if (rows.length === 0) {
        // determine header count
        const headerCount = columns.length;
        const message = loading ? "Memuat data..." : "Tidak ada data";
        return (
            <div className="overflow-x-auto bg-white">
                <table className="min-w-full">
                    <thead className={headerClassName}>
                        <tr>
                            {columns.map((c, idx) => (
                                <th key={idx} className={`px-4 py-3 text-left text-xs font-medium tracking-wider ${c.className || ""}`} style={{ width: c.width || undefined }}>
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

    return <Table columns={columns} data={rows} headerClassName={headerClassName} rowKey={(r) => r.id} />;
}
