import React from "react";
import Table from "../Table";

/**
 * ActivityLogTableContent
 * Props:
 *  - data: array activity items (paginated slice)
 *  - startIndex: number (0-based)
 *  - headerClassName: optional
 *  - loading: optional boolean
 */
export default function ActivityLogTableContent({
  data = [],
  startIndex = 0,
  headerClassName = "bg-[var(--color-table-activity)] text-[var(--color-text)]",
  loading = false,
}) {
  // defensive
  const rows = Array.isArray(data) ? data.map((r, i) => ({ __no: startIndex + i + 1, ...r })) : [];

  const formatDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const formatTime = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${min}`;
  };

// accessors tolerant to snake_case or camelCase keys from API
const getUserName = (row) => (row.user_name ?? row.userName ?? row.user) || "-";
const getRole = (row) => row.role ?? row.user_role ?? "-";
const getActivity = (row) => row.activity ?? row.message ?? "-";
const getIp = (row) => (row.ip ?? row.ip_address) ?? "-";
const getTimestamp = (row) => row.timestamp ?? row.created_at ?? row.time ?? null;


  const columns = [
    {
      header: "No",
      accessor: (row) => row.__no,
      width: "64px",
      className: "text-center",
    },
    {
      header: "Date",
      accessor: (row) => formatDate(getTimestamp(row)),
      width: "120px",
      className: "text-center",
    },
    {
      header: "Time",
      accessor: (row) => formatTime(getTimestamp(row)),
      width: "90px",
      className: "text-center",
    },
    {
      header: "User Name",
      accessor: (row) => getUserName(row),
      width: "140px",
    },
    {
      header: "Role",
      accessor: (row) => <span className="capitalize">{getRole(row)}</span>,
      width: "120px",
      className: "text-center",
    },
    {
      header: "Activity",
      accessor: (row) => <div className="text-sm leading-snug">{getActivity(row)}</div>,
    },
    {
      header: "IP Address",
      accessor: (row) => getIp(row),
      width: "160px",
      className: "text-center",
    },
  ];

  // show friendly empty/loading state handled by Table or fallback UI
  if (loading) {
    return (
      <div className="py-12 text-center text-gray-500">
        Memuat aktivitas...
      </div>
    );
  }

  return <Table columns={columns} data={rows} headerClassName={headerClassName} rowKey={(r) => r.id ?? r.__no} />;
}
