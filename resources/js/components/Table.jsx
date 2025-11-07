/**
 * Table (reusable)
 *
 * Props:
 * - columns: [{ header: string|ReactNode, accessor: string | (row)=>ReactNode, width?: string, className?: string }]
 * - data: array of rows
 * - headerClassName: string (tailwind classes) for the <thead> row
 * - rowKey: string (field name) or (row)=>uniqueKey
 * - limit: number (optional) - how many rows to display
 * - emptyMessage: string (optional)
 */
export default function Table({
    columns = [],
    data = [],
    headerClassName = "bg-gray-100",
    rowKey = (r, i) => i,
    limit = null,
    emptyMessage = "No data",
}) {
    const rows = Array.isArray(data) ? data : [];
    const displayRows = Number.isInteger(limit) ? rows.slice(0, limit) : rows;

    // normalize rowKey to function
    const getRowKey = typeof rowKey === "function" ? rowKey : (r) => r[rowKey];

    return (
        <div className="overflow-x-auto">
            <table className="min-w-full text-left divide-y divide-gray-200">
                <thead className={headerClassName}>
                    <tr>
                        {columns.map((col, idx) => (
                        <th
                            key={`th-${idx}`}
                            scope="col"
                            style={col.width ? { width: col.width } : undefined}
                            className={`px-4 py-3 text-xs text-center font-medium ${col.headerClassName ?? ""}`}
                        >
                            {col.header}
                        </th>
                        ))}
                    </tr>
                </thead>

                <tbody className="bg-white divide-y divide-gray-100">
                    {displayRows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length} className="px-4 py-6 text-center text-sm text-gray-500">
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        displayRows.map((row, rIdx) => (
                        <tr key={getRowKey(row, rIdx)} className="hover:bg-gray-50">
                            {columns.map((col, cIdx) => {
                            const cell =
                                typeof col.accessor === "function" ? col.accessor(row) : row[col.accessor];
                            return (
                                <td key={`td-${rIdx}-${cIdx}`} className={`px-4 py-3 text-sm text-gray-700 ${col.className ?? ""}`}>
                                {cell}
                                </td>
                            );
                            })}
                        </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}
