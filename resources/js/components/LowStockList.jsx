import React, { useEffect, useState } from "react";
import { fetchLowStockItems } from "../services/dashboardDataService";

/**
 * LowStockList (fetches from backend)
 *
 * Props:
 * - threshold (number) default 5
 * - limit (number|null) default 5
 * - title (string) default "Low Stock Items"
 * - showCategoryIcon (bool) default true
 * - onItemClick (fn) optional, receives item
 * - emptyMessage (string)
 * - className (string)
 */
export default function LowStockList({
    threshold = 5,
    limit = 5,
    title = "Low Stock Items",
    showCategoryIcon = true,
    onItemClick = null,
    emptyMessage = "No low stock items",
    className = "",
}) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let mounted = true;
        (async () => {
            setLoading(true);
            try {
                const data = await fetchLowStockItems({ threshold, limit, sortAsc: true });
                if (!mounted) return;
                setItems(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error("fetchLowStockItems error:", err);
                if (!mounted) return;
                setItems([]);
            } finally {
                if (mounted) setLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, [threshold, limit]);

    const resolveIconFor = (item) => {
        const FALLBACK = "/images/icon-ot.png";
        if (!item) return FALLBACK;

        // backend may provide category_icon directly
        if (item.category_icon) return item.category_icon;

        // try category code or name-based images (optional)
        // if you store icons at /storage/category_icons/{filename}
        if (item.category_code) {
            // e.g. /storage/category_icons/{code}.png (adjust to your storage naming)
            return `/storage/category_icons/${item.category_code}.png`;
        }
        if (item.category) {
            // fallback: try slugify or map name -> icon file, else fallback
            const slug = String(item.category).trim().toLowerCase().replace(/\s+/g, '-');
            return `/storage/category_icons/${slug}.png`;
        }

        return FALLBACK;
    };

    const handleClick = (item) => {
        if (typeof onItemClick === "function") onItemClick(item);
    };

    return (
        <div className={`${className}`}>
            <div className="flex items-center justify-between mb-3">
                <h4 className="text-lg font-semibold">{title}</h4>
                <div className="text-xs text-gray-500">Threshold: ≤ {threshold}</div>
            </div>

            {loading ? (
                <div className="py-6 text-center text-sm text-gray-500">Loading...</div>
            ) : items.length === 0 ? (
                <div className="py-6 text-center text-sm text-gray-500">{emptyMessage}</div>
            ) : (
                <ul className="space-y-3">
                    {items.map((it) => {
                        const icon = resolveIconFor(it);
                        const qty = Number(it.quantity || 0);
                        const badgeClass =
                            qty <= 2
                            ? "bg-red-100 text-red-800"
                            : "bg-yellow-100 text-yellow-800";

                        return (
                            <li
                                key={it.id}
                                className="flex items-center gap-3 p-2 rounded hover:bg-gray-50"
                                onClick={() => handleClick(it)}
                                role={onItemClick ? "button" : "listitem"}
                            >
                                {showCategoryIcon && (
                                    <div className="w-10 h-10 flex items-center justify-center bg-gray-50 rounded-md overflow-hidden flex-shrink-0">
                                        <img src={icon} alt={it.category || "icon"} className="max-w-full max-h-full" />
                                    </div>
                                )}

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="truncate">
                                            <div className="text-sm font-medium text-gray-800">{it.name}</div>
                                            <div className="text-xs text-gray-500 truncate">{it.sku} • {it.brand}</div>
                                        </div>

                                        <div className={`px-2 py-0.5 text-xs font-semibold rounded-full ${badgeClass} whitespace-nowrap`}>
                                            {it.quantity} pcs left
                                        </div>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
