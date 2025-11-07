import React, { useEffect, useMemo, useState } from "react";
import Table from "../Table";
import { fetchRecentTransactions } from "../../services/dashboardDataService";

/**
 * RecentTransactions
 *
 * Props:
 * - user: current user object { id, role, ... }
 * - limit: number of rows to display (default 10)
 * - headerClassName: tailwind classes for header background
 */
export default function RecentTransactions({ user, limit = 10, headerClassName = "bg-gray-100" }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  // fetch recent transactions whenever user or limit changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const data = await fetchRecentTransactions(limit);
        if (!mounted) return;
        setRows(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("fetchRecentTransactions error:", err);
        setRows([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [user, limit]);

  // format helpers (reuse your existing formatting)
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

  const displayCreatedBy = (row) => {
    if (!row.creator) return "-";
    return `${row.creator.name} ${row.creator.role ? `- ${row.creator.role}` : ""}`;
  };

  const columns = [
    {
      header: "Time",
      accessor: (row) => formatTime(row.date),
      width: "auto",
      className: "whitespace-nowrap text-xs text-center",
    },
    {
      header: "Date",
      accessor: (row) => formatDate(row.date),
      width: "auto",
      className: "whitespace-nowrap text-xs text-center",
    },
    {
      header: "Item",
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="text-xs text-gray-500">{row.itemSku ? `${row.itemSku} - ` : ""}</span>
          <span className="text-xs font-medium">{row.itemName}</span>
        </div>
      ),
    },
    {
      header: "Type",
      accessor: (row) => (
        <span
          className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${
            row.type === "incoming" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {String(row.type).charAt(0).toUpperCase() + String(row.type).slice(1)}
        </span>
      ),
      width: "auto",
      className: "whitespace-nowrap text-xs text-center",
    },
    {
      header: "Quantity",
      accessor: (row) => <span className="font-semibold ">{row.quantity}</span>,
      width: "auto",
      className: "text-xs text-center",
    },
    {
      header: "Created By",
      accessor: (row) => <div className="text-xs">{displayCreatedBy(row)}</div>,
      width: "auto",
      className: "whitespace-wrap text-xs text-center",
    },
  ];

  return (
    <div>
      <h4 className="mb-3 text-lg font-semibold">Recent Transactions</h4>

      <Table
        columns={columns}
        data={rows}
        limit={limit}
        headerClassName={headerClassName}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Loading..." : "No transactions"}
      />
    </div>
  );
}
