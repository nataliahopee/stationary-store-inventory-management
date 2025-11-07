import React, { useMemo } from "react";
import Table from "../Table";
import Button from "../Buttons";
import { Info, SquarePen, Trash2 } from "lucide-react";

import { displayCreatedBy } from "../../services/dataService";

export default function OutgoingTableContent({
    user,
    transactions = [],
    startIndex = 0,
    loading = false,
    onInfo = null,
    onEdit = null,
    onDelete = null,
    headerClassName = null,
}) {
    // defensive fallback
    const rows = Array.isArray(transactions) ? transactions : [];

    // default handlers (can be overridden by parent callbacks)
    const handleInfo = (tx) => {
        if (typeof onInfo === "function") return onInfo(tx);
        const attCount = (tx.attachments || []).length;
        alert(`Attachments for ${tx.code || tx.id}: ${attCount} file(s)`);
    };

    const handleEdit = (tx) => {
        if (typeof onEdit === "function") return onEdit(tx);
        alert(`Edit outgoing transaction: ${tx.code || tx.id} (implement edit form)`);
    };

    const handleDelete = (tx) => {
        if (typeof onDelete === "function") return onDelete(tx);
        if (!confirm(`Are you sure you want to delete transaction ${tx.code || tx.id}?`)) return;
        alert(`(demo) Deleted transaction ${tx.code || tx.id}`);
    };

    // small helpers for date/time formatting
    const formatDate = (iso) => {
        if (!iso) return "";
        const d = new Date(iso);
        const dd = String(d.getDate()).padStart(2, "0");
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const yyyy = d.getFullYear();
        return `${dd}-${mm}-${yyyy}`;
    };

    const formatTime = (iso) => {
        if (!iso) return "";
        const d = new Date(iso);
        const hh = String(d.getHours()).padStart(2, "0");
        const min = String(d.getMinutes()).padStart(2, "0");
        return `${hh}:${min}`;
    };

    // prepare rows with stable numbering __no using startIndex
    const rowsWithNo = rows.map((r, idx) => ({ __no: startIndex + idx + 1, ...r }));

    const columns = [
        {
            header: "No",
            accessor: (row) => row.__no,
            width: "60px",
            className: "text-xs text-center",
        },
        {
            header: "Transaction Code",
            accessor: (row) => row.in_code ?? row.code ?? row.id,
            width: "180px",
            className: "whitespace-nowrap text-xs text-center",
        },
        {
            header: "Date",
            accessor: (row) => formatDate(row.date),
            width: "110px",
            className: "whitespace-nowrap text-xs text-center",
        },
        {
            header: "Time",
            accessor: (row) => formatTime(row.date),
            width: "90px",
            className: "text-xs text-center",
        },
        {
            header: "Item",
            accessor: (row) => (
                <div className="flex flex-col">
                <span className="text-xs">{row.itemSku}</span>
                <span className="text-xs font-medium">{row.itemName}</span>
                </div>
            ),
            width: "150px",
        },
        {
            header: "Quantity",
            accessor: (row) => <span className="font-semibold">{row.quantity}</span>,
            // width: "100px",
            className: "text-center",
        },
        {
            header: "Notes",
            accessor: (row) => <div className="text-xs text-gray-600 truncate" title={row.notes}>{row.notes}</div>,
        },
        {
            header: "Created By",
            accessor: (row) => {
                const name = row.createdByName ?? row.creator?.name ?? row.creator_name ?? "Unknown";
                const role =
                    row.creator?.role ??
                    row.createdByRole ??
                    row.creator_role ??
                    row.created_by_role ??
                    null;
                const text = role ? `${name} - ${role}` : name;
                return <div className="text-xs">{text}</div>;
            },
            width: "150px",
            className: "text-xs",
        },
        {
            header: "Action",
            accessor: (row) => {
                return(
                    <div className="flex items-center gap-2 justify-center">
                        <Button
                            icon={<Info />}
                            iconOnly
                            ariaLabel="Info / Attachments"
                            variant="info"
                            size="sm"
                            onClick={() => handleInfo(row)}
                        />
                        <Button
                            icon={<SquarePen />}
                            iconOnly
                            ariaLabel="Edit transaction"
                            variant="warning"
                            size="sm"
                            onClick={() => handleEdit(row)}
                        />
                        <Button
                            icon={<Trash2 />}
                            iconOnly
                            ariaLabel="Delete transaction"
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(row)}
                        />
                    </div>
                );
            },
            width: "220px",
            className: "whitespace-nowrap",
        },
    ];

    // headerClassName default based on role (unless parent passed headerClassName)
    const defaultHeaderClass = "bg-[var(--color-neutral)] text-[var(--color-text)]";
        // user?.role === "admin"
        //   ? "bg-blue-600 text-white"
        //   : user?.role === "manager"
        //   ? "bg-emerald-600 text-white"
        //   : "bg-gray-100 text-gray-700";

    // If there are no rows: render table header + single row message
    if (!rowsWithNo || rowsWithNo.length === 0) {
        const headerCount = columns.length;
        const message = loading ? "Memuat data..." : "Tidak ada data";
        return (
            <div className="overflow-x-auto bg-white">
                <table className="min-w-full">
                    <thead className={headerClassName ?? "bg-[var(--color-neutral)] text-[var(--color-text)]"}>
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
        <Table
            columns={columns}
            data={rowsWithNo}
            headerClassName={headerClassName ?? defaultHeaderClass}
            rowKey={(r) => r.id}
        />
        </div>
    );
}