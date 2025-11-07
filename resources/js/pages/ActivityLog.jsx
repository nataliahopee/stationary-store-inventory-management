import React, { useEffect, useMemo, useState, useRef } from "react";
import { useAuth } from "../auth";
import Input from "../components/Input";
import Button from "../components/Buttons";
import Paginations from "../components/Paginations";
import ActivityLogContent from "../components/table-contents/ActivityLogTableContent";
import { getActivityLog } from "../services/dataService";
import { Eraser } from 'lucide-react';

import { fetchActivityLogs } from "../services/activityService";
import Swal from "sweetalert2";


/**
 * ActivityLogTableContent
 * Props:
 *  - data: array activity items (paginated slice)
 *  - startIndex: number (0-based)
 *  - headerClassName: optional
 *  - loading: optional boolean
 */

const CATEGORIES = [
    { key: "all", label: "All Categories" },
    { key: "items", label: "Items" },
    { key: "incoming", label: "Incoming Transactions" },
    { key: "outgoing", label: "Outgoing Transactions" },
    { key: "users", label: "Users" },
];

// keywords to detect category from activity text (lowercase)
const CATEGORY_KEYWORDS = {
    items: ["item", "sku"],
    incoming: ["incoming", "in-"],
    outgoing: ["outgoing", "out-"],
    users: ["user", "admin", "role", "login", "password", "reset", "added user", "deleted user", "edited user"],
};

function toInputDateString(d) {
    if (!d) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

export default function ActivityLog() {
    const { user } = useAuth();
    const isAdmin = user && user.role === "admin";

    // load activity
    const [activities, setActivities] = useState([]);
    const [meta, setMeta] = useState(null);
    const [loading, setLoading] = useState(true);

    // counts per category (we request totals for badges)
    const [counts, setCounts] = useState({ all: 0, items: 0, incoming: 0, outgoing: 0, users: 0 });
    const countsRef = useRef({}); // avoid stale closures

    // UI state
    const [category, setCategory] = useState("all");
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [dateFrom, setDateFrom] = useState(null); // Date object or null
    const [dateTo, setDateTo] = useState(null); // Date object or null
    const [perPage, setPerPage] = useState(5);
    const [page, setPage] = useState(1);

    // sync debounced search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(t);
    }, [search]);
    
    // reset page when filters change
    useEffect(() => {
        setPage(1);
    }, [category, debouncedSearch, dateFrom, dateTo, perPage]);

  // helper: build params for API
  const buildParams = (overrides = {}) => {
    const params = {
      page: overrides.page ?? page,
      per_page: overrides.per_page ?? perPage,
      search: debouncedSearch || undefined,
      from: dateFrom ? new Date(dateFrom.getFullYear(), dateFrom.getMonth(), dateFrom.getDate(), 0, 0, 0).toISOString() : undefined,
      to: dateTo ? new Date(dateTo.getFullYear(), dateTo.getMonth(), dateTo.getDate(), 23, 59, 59).toISOString() : undefined,
      category: category === "all" ? undefined : category,
    };
    // remove undefined keys
    Object.keys(params).forEach(k => params[k] === undefined && delete params[k]);
    return params;
  };

  // fetch page data
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const params = buildParams();
        const payload = await fetchActivityLogs(params); // expects paginator object
        if (!mounted) return;
        setActivities(payload.data ?? []);
        setMeta({
          current_page: payload.current_page ?? payload.meta?.current_page ?? 1,
          last_page: payload.last_page ?? payload.meta?.last_page ?? 1,
          per_page: payload.per_page ?? payload.meta?.per_page ?? perPage,
          total: payload.total ?? payload.meta?.total ?? (payload.data ? payload.data.length : 0),
        });
      } catch (err) {
        console.error("fetchActivityLogs error:", err);
        Swal.fire({ icon: "error", title: "Gagal memuat", text: err?.response?.data?.message || err.message || "Please try again" });
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, dateFrom, dateTo, perPage, page, category]);

  // fetch counts for tabs (we call server with per_page=1 to get meta.total)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // all total
        const allResp = await fetchActivityLogs({ per_page: 1, ...buildParams({ page: 1, per_page: 1, category: undefined }) });
        const allTotal = allResp.total ?? allResp.meta?.total ?? (allResp.data ? allResp.data.length : 0);

        // for each category (except 'all') request per_page=1 & category filter
        const cats = ["items","incoming","outgoing","users"];
        const promises = cats.map(c => fetchActivityLogs({ per_page: 1, page: 1, category: c }));
        const results = await Promise.all(promises);
        const newCounts = {
          all: allTotal,
          items: results[0]?.total ?? results[0]?.meta?.total ?? 0,
          incoming: results[1]?.total ?? results[1]?.meta?.total ?? 0,
          outgoing: results[2]?.total ?? results[2]?.meta?.total ?? 0,
          users: results[3]?.total ?? results[3]?.meta?.total ?? 0,
        };
        if (!mounted) return;
        countsRef.current = newCounts;
        setCounts(newCounts);
      } catch (err) {
        // don't fail the whole page; just log
        console.warn("Failed to fetch counts", err);
      }
    })();
    return () => { mounted = false; };
    // we re-fetch counts when date range or search/category changes, to reflect those filters
  }, [debouncedSearch, dateFrom, dateTo]);

  // pagination helper for Paginations component
  const total = meta?.total ?? 0;
  const currentPage = meta?.current_page ?? page;
  const totalPages = meta?.last_page ?? 1;

  // page change handler
  const onPageChange = (p) => {
    setPage(p);
    // scroll to top of table card if desired
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetFilters = () => {
    setCategory("all");
    setSearch("");
    setDateFrom(null);
    setDateTo(null);
    setPerPage(10);
    setPage(1);
  };

  // compute startIndex for table numbering (0-based)
  const startIndex = ((meta?.current_page ?? page) - 1) * (meta?.per_page ?? perPage);


    if (!isAdmin) {
        return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Users Activity Log</h1>
            <div className="bg-white p-6 rounded shadow">
                <div className="text-sm text-gray-700">Halaman ini hanya dapat diakses oleh admin.</div>
            </div>
        </div>
        );
    }

    return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Users Activity Log</h1>

            {/* Tabs */}
            <div className="mb-4">
                <nav className="flex gap-6 items-end text-sm">
                    {CATEGORIES.map(cat => {
                        const key = cat.key;
                        const label = cat.label;
                        const cnt = counts[key] ?? 0;
                        const active = category === key;
                        return (
                        <button
                            key={key}
                            onClick={() => setCategory(key)}
                            className={`pb-2 ${active ? "text-pink-600 border-b-2 border-pink-200 font-medium" : "text-gray-600 hover:text-gray-800"}`}
                        >
                            <span>{label}</span>
                            <span className="ml-2 text-xs text-gray-400">{cnt}</span>
                        </button>
                        );
                    })}
                </nav>
                <div className="border-t border-gray-200" />
            </div>

            {/* Toolbar: search, year, perPage, reset */}
            <div className="py-4 mb-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                        <div style={{ minWidth: 340 }}>
                            <Input
                                label="Search"
                                type="text"
                                id="act_search"
                                placeholder="Search activity, user, role, ip..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
            
                        {/* Date range inputs */}
                        <div className="flex items-center gap-2">
                            <div>
                                <Input
                                    label="From"
                                    type="date"
                                    id="date_from"
                                    value={dateFrom ? toInputDateString(dateFrom) : ""}
                                    onChange={(e) => setDateFrom(e.target.value ? new Date(e.target.value) : null)}
                                />
                            </div>
            
                            <div>
                                <Input
                                    label="To"
                                    type="date"
                                    id="date_to"
                                    value={dateTo ? toInputDateString(dateTo) : ""}
                                    onChange={(e) => setDateTo(e.target.value ? new Date(e.target.value) : null)}
                                />
                            </div>
                        </div>
            
                        <div>
                            <Input
                                label="Show"
                                type="select"
                                id="perPageActivity"
                                value={perPage}
                                onChange={(e) => {
                                    setPerPage(Number(e.target.value));
                                    setPage(1);
                                }}
                                options={[5, 10, 20, 50].map((v) => ({ value: v, label: v }))}
                            />
                        </div>
                    </div>
        
                    <div className="self-end gap-3">
                        <Button icon={<Eraser />} variant="neutral" size="md" onClick={handleResetFilters}>
                            Reset Filters
                        </Button>
                    </div>
                </div>
            </div>

            {/* Table card */}
            <div className="space-y-4">
                <ActivityLogContent 
                    data={activities} 
                    startIndex={startIndex} 
                    loading={loading} 
                />
                <Paginations
                    total={total}
                    currentPage={currentPage}
                    perPage={perPage}
                    onPageChange={(p) => setPage(p)}
                    showPerPageControl={false}
                    perPageOptions={[5, 10, 20, 50]}
                    showPageNumbers={true}
                />
            </div>
        </div>
    );
}
