/**
 * Paginations (controlled)
 *
 * Props:
 * - total: number (total entries)
 * - currentPage: number (1-based)
 * - perPage: number
 * - onPageChange: fn(page: number)
 * - onPerPageChange: fn(perPage: number) optional
 * - perPageOptions: number[] (default [5,10,25,50])
 * - showPageNumbers: bool (default true)
 * - showPerPageControl: bool (default true) // NEW: whether to show the "Show X entries" select inside this component
 */
export default function Paginations({
    total = 0,
    currentPage = 1,
    perPage = 10,
    onPageChange = () => {},
    onPerPageChange = () => {},
    perPageOptions = [5, 10, 25, 50],
    showPageNumbers = true,
    showPerPageControl = true,
}) {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(Math.max(1, currentPage), totalPages);

    const start = total === 0 ? 0 : (page - 1) * perPage + 1;
    const end = Math.min(total, page * perPage);

    const goPrev = () => onPageChange(Math.max(1, page - 1));
    const goNext = () => onPageChange(Math.min(totalPages, page + 1));

    const buildPageNumbers = () => {
        const pages = [];
        const windowSize = 5;
        let startPage = Math.max(1, page - Math.floor(windowSize / 2));
        let endPage = startPage + windowSize - 1;
        if (endPage > totalPages) {
            endPage = totalPages;
            startPage = Math.max(1, endPage - windowSize + 1);
        }
        for (let p = startPage; p <= endPage; p++) pages.push(p);
        return pages;
    };

    const pageNumbers = buildPageNumbers();

    return (
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="text-xs text-gray-600">
                Showing <span className="font-medium">{start}</span> to <span className="font-medium">{end}</span> of <span className="font-medium">{total}</span> entries
            </div>

            <div className="flex items-center gap-3">
                {/* per-page select: only render if allowed */}
                {showPerPageControl && (
                    <div className="flex items-center gap-2 text-xs text-gray-700">
                        <span>Show</span>
                        <select
                            value={perPage}
                            onChange={(e) => {
                                const newPer = Number(e.target.value);
                                if (typeof onPerPageChange === "function") onPerPageChange(newPer);
                                onPageChange(1); // reset page to 1 when perPage changes
                            }}
                            className="border rounded px-2 py-1 text-xs"
                        >
                            {perPageOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                {opt}
                                </option>
                            ))}
                        </select>
                        <span>entries</span>
                    </div>
                )}

                <button
                    onClick={goPrev}
                    disabled={page <= 1}
                    className={`px-3 py-1 text-xs rounded ${page <= 1 ? "text-gray-400 bg-gray-50" : "text-gray-700 bg-white hover:bg-[var(--color-primary)] hover:text-white"}`}
                >
                    Previous
                </button>

                {showPageNumbers && (
                <div className="flex items-center gap-1">
                    {pageNumbers.map((p) => (
                        <button
                            key={p}
                            onClick={() => onPageChange(p)}
                            className={`px-2 py-1 text-xs rounded ${p === page ? "bg-[var(--color-primary)] text-white" : "bg-white text-gray-700 hover:bg-[var(--color-primary)] hover:text-white"}`}
                        >
                            {p}
                        </button>
                    ))}
                    {totalPages > pageNumbers[pageNumbers.length - 1] && <span className="px-2 text-xs text-gray-400">...</span>}
                </div>
                )}

                <button
                    onClick={goNext}
                    disabled={page >= totalPages}
                    className={`px-3 py-1 text-xs rounded ${page >= totalPages ? "text-gray-400 bg-gray-50" : "text-gray-700 bg-white hover:bg-[var(--color-primary)] hover:text-white"}`}
                >
                    Next
                </button>
            </div>
        </div>
    );
}
